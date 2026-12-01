begin;
alter table public.geo_plays add column if not exists started_at timestamptz;
create or replace function public.geo_next(p_region text,p_pano text default null,p_lat float8 default null,p_lng float8 default null,p_heading float8 default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.geo_locations%rowtype; g public.geo_plays%rowtype;
begin
 if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
 if p_region not in ('world','europe','turkey') then raise exception 'Bölge geçersiz'; end if;
 perform pg_catalog.pg_advisory_xact_lock(8172026);
 select a.* into l from public.geo_locations a left join public.geo_plays b on b.location_id=a.id and b.user_id=auth.uid() where a.region=p_region and (b.id is null or b.completed_at is null) order by (b.id is not null) desc, a.created_at,a.id limit 1;
 if not found then
  if p_pano is null then return null; end if;
  if exists(select 1 from public.geo_locations where pano=p_pano) then return null; end if;
  insert into public.geo_locations(region,pano,lat,lng,heading) values(p_region,p_pano,p_lat,p_lng,p_heading) returning * into l;
 end if;
 insert into public.geo_plays(user_id,location_id) values(auth.uid(),l.id) on conflict(user_id,location_id) do nothing;
 select * into g from public.geo_plays where user_id=auth.uid() and location_id=l.id;
 update public.geo_plays set started_at=coalesce(started_at,clock_timestamp()) where id=g.id returning * into g;
 return jsonb_build_object('id',g.id,'pano',l.pano,'heading',l.heading,'remaining_ms',greatest(0,extract(epoch from (g.started_at+interval '60 seconds'-clock_timestamp()))*1000));
end $$;
create or replace function public.geo_submit(p_id uuid,p_lat float8,p_lng float8) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.geo_plays%rowtype; l public.geo_locations%rowtype; d float8; s integer;
begin
 if auth.uid() is null or (p_lat is null) <> (p_lng is null) or (p_lat is not null and not(p_lat between -90 and 90 and p_lng between -180 and 180)) then raise exception 'Geçersiz tahmin'; end if;
 select * into g from public.geo_plays where id=p_id and user_id=auth.uid() for update;
 if not found then raise exception 'Oyun bulunamadı'; end if;
 select * into l from public.geo_locations where id=g.location_id;
 if g.completed_at is null then
 if p_lat is null or (g.started_at is not null and clock_timestamp()>=g.started_at+interval '60 seconds') then
 update public.geo_plays set lat=null,lng=null,km=null,score=0,completed_at=clock_timestamp() where id=g.id returning * into g;
 else
 d:=12742*asin(sqrt(least(1.0,power(sin(radians(l.lat-p_lat)/2),2)+cos(radians(p_lat))*cos(radians(l.lat))*power(sin(radians(l.lng-p_lng)/2),2))));
 s:=round(5000*exp(-d/1000.0));
 update public.geo_plays set lat=p_lat,lng=p_lng,km=d,score=s,completed_at=now() where id=g.id returning * into g;
 end if;
 end if;
 return jsonb_build_object('location_id',l.id,'target_lat',l.lat,'target_lng',l.lng,'lat',g.lat,'lng',g.lng,'km',g.km,'score',g.score);
end $$;

commit;
