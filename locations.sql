begin;
alter table public.geo_plays add column if not exists started_at timestamptz;
alter table public.geo_locations add column if not exists pool_version integer not null default 1;
create or replace function public.geo_next(p_region text,p_pano text default null,p_lat float8 default null,p_lng float8 default null,p_heading float8 default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.geo_locations%rowtype; g public.geo_plays%rowtype;
begin
 if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
 if p_region not in ('world','europe','turkey') then raise exception 'Bölge geçersiz'; end if;
 perform pg_catalog.pg_advisory_xact_lock(8172026);
 select a.* into l from public.geo_locations a left join public.geo_plays b on b.location_id=a.id and b.user_id=auth.uid() where a.region=p_region and ((b.id is not null and b.completed_at is null) or (b.id is null and a.pool_version=2)) order by (b.id is not null) desc, pg_catalog.random() limit 1;
 if not found then
  if p_pano is null then return null; end if;
  if exists(select 1 from public.geo_locations where pano=p_pano) then return null; end if;
  insert into public.geo_locations(region,pano,lat,lng,heading,pool_version) values(p_region,p_pano,p_lat,p_lng,p_heading,2) returning * into l;
 end if;
 insert into public.geo_plays(user_id,location_id) values(auth.uid(),l.id) on conflict(user_id,location_id) do nothing;
 select * into g from public.geo_plays where user_id=auth.uid() and location_id=l.id;
 update public.geo_plays set started_at=coalesce(started_at,clock_timestamp()) where id=g.id returning * into g;
 return jsonb_build_object('id',g.id,'pano',l.pano,'heading',l.heading,'remaining_ms',greatest(0,extract(epoch from (g.started_at+interval '60 seconds'-clock_timestamp()))*1000));
end $$;
commit;
