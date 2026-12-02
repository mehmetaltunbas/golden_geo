begin;
create or replace function public.geo_comparison_history() returns table(location_id uuid,score integer,km float8,completed_at timestamptz,guess_count bigint,players jsonb) language sql security definer set search_path='' as $$
 select own.location_id,own.score,own.km,own.completed_at,stats.guess_count,stats.players
 from public.geo_plays own
 cross join lateral (
 select count(*) filter(where g.km is not null) as guess_count,
 jsonb_agg(jsonb_build_object('player',split_part(u.email,'@',1),'score',g.score,'km',g.km,'lat',g.lat,'lng',g.lng) order by g.km nulls last,g.id) as players,
 max(g.completed_at) as latest
 from public.geo_plays g join auth.users u on u.id=g.user_id
 where g.location_id=own.location_id and g.completed_at is not null
 ) stats
 where own.user_id=auth.uid() and own.completed_at is not null
 order by stats.guess_count desc,stats.latest desc,own.location_id;
$$;
revoke all on function public.geo_comparison_history() from public,anon;
grant execute on function public.geo_comparison_history() to authenticated;
commit;
