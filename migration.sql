begin;
create table if not exists public.geo_locations(id uuid primary key default gen_random_uuid(), region text not null check(region in ('world','europe','turkey')), pano text not null unique, lat float8 not null check(lat between -90 and 90), lng float8 not null check(lng between -180 and 180), heading float8 not null, created_at timestamptz default now());
create table if not exists public.geo_plays(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, location_id uuid not null references public.geo_locations(id), lat float8, lng float8, km float8, score integer, completed_at timestamptz, unique(user_id,location_id));
alter table public.geo_locations enable row level security;
alter table public.geo_plays enable row level security;
revoke all on public.geo_locations,public.geo_plays from anon,authenticated;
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
 return jsonb_build_object('id',g.id,'pano',l.pano,'heading',l.heading);
end $$;
create or replace function public.geo_submit(p_id uuid,p_lat float8,p_lng float8) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.geo_plays%rowtype; l public.geo_locations%rowtype; d float8; s integer;
begin
 if auth.uid() is null or p_lat is null or p_lng is null or not(p_lat between -90 and 90 and p_lng between -180 and 180) then raise exception 'Geçersiz tahmin'; end if;
 select * into g from public.geo_plays where id=p_id and user_id=auth.uid() for update;
 if not found then raise exception 'Oyun bulunamadı'; end if;
 select * into l from public.geo_locations where id=g.location_id;
 if g.completed_at is null then
 d:=12742*asin(sqrt(least(1.0,power(sin(radians(l.lat-p_lat)/2),2)+cos(radians(p_lat))*cos(radians(l.lat))*power(sin(radians(l.lng-p_lng)/2),2))));
 s:=round(5000*exp(-d/1000.0));
 update public.geo_plays set lat=p_lat,lng=p_lng,km=d,score=s,completed_at=now() where id=g.id returning * into g;
 end if;
 return jsonb_build_object('location_id',l.id,'target_lat',l.lat,'target_lng',l.lng,'lat',g.lat,'lng',g.lng,'km',g.km,'score',g.score);
end $$;
create or replace function public.geo_results(p_location uuid) returns table(player text,lat float8,lng float8,km float8,score integer,target_lat float8,target_lng float8) language sql security definer set search_path='' as $$
 select split_part(u.email,'@',1),g.lat,g.lng,g.km,g.score,l.lat,l.lng from public.geo_plays g join public.geo_locations l on l.id=g.location_id join auth.users u on u.id=g.user_id where g.location_id=p_location and g.completed_at is not null and exists(select 1 from public.geo_plays own where own.location_id=p_location and own.user_id=auth.uid() and own.completed_at is not null) order by g.km;
$$;
create or replace function public.geo_history() returns table(location_id uuid,region text,score integer,km float8,completed_at timestamptz) language sql security definer set search_path='' as $$ select g.location_id,l.region,g.score,g.km,g.completed_at from public.geo_plays g join public.geo_locations l on l.id=g.location_id where g.user_id=auth.uid() and g.completed_at is not null order by g.completed_at desc; $$;
create or replace function public.geo_leaderboard(p_period text) returns table(player text,score bigint,games bigint,average numeric) language sql security definer set search_path='' as $$ select split_part(u.email,'@',1),sum(g.score),count(*),round(avg(g.score),0) from public.geo_plays g join auth.users u on u.id=g.user_id where auth.uid() is not null and g.completed_at is not null and (p_period='all' or (p_period='week' and g.completed_at>=now()-interval '7 days') or (p_period='day' and g.completed_at>=now()-interval '24 hours')) group by u.id,u.email order by sum(g.score) desc; $$;
revoke all on function public.geo_next(text,text,float8,float8,float8),public.geo_submit(uuid,float8,float8),public.geo_results(uuid),public.geo_history(),public.geo_leaderboard(text) from public,anon;
grant execute on function public.geo_next(text,text,float8,float8,float8),public.geo_submit(uuid,float8,float8),public.geo_results(uuid),public.geo_history(),public.geo_leaderboard(text) to authenticated;
commit;
