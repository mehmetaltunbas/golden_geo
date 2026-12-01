-- Run once in a new Supabase project.
create table public.games (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 region text not null check(region in ('world','europe','turkey')),
 started_at timestamptz not null default now(),
 completed_at timestamptz,
 total_score integer not null default 0
);
create table public.rounds (
 game_id uuid references public.games(id) on delete cascade,
 round_number integer check(round_number between 1 and 5),
 target_lat double precision not null, target_lng double precision not null,
 score integer not null default 0, finished boolean not null default false,
 primary key(game_id,round_number)
);
create table public.guesses (
 game_id uuid, round_number integer, attempt integer check(attempt between 1 and 6),
 latitude double precision not null, longitude double precision not null,
 distance_km double precision not null, created_at timestamptz default now(),
 primary key(game_id,round_number,attempt),
 foreign key(game_id,round_number) references public.rounds(game_id,round_number) on delete cascade
);
alter table public.games enable row level security;
alter table public.rounds enable row level security;
alter table public.guesses enable row level security;
create policy own_games on public.games for select to authenticated using(user_id=auth.uid());
revoke all on public.games,public.rounds,public.guesses from anon,authenticated;
grant select on public.games to authenticated;
create function public.start_game(p_region text) returns uuid language plpgsql security definer set search_path='' as $$
declare gid uuid;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 insert into public.games(user_id,region) values(auth.uid(),p_region) returning id into gid;
 return gid;
end; $$;
create function public.record_guess(p_game uuid,p_round integer,p_lat double precision,p_lng double precision,p_target_lat double precision,p_target_lng double precision) returns void language plpgsql security definer set search_path='' as $$
declare g public.games%rowtype; r public.rounds%rowtype; n integer; km double precision; pts integer; finished_now boolean;
begin
 select * into g from public.games where id=p_game and user_id=auth.uid() for update;
 if not found or g.completed_at is not null then raise exception 'Invalid game'; end if;
 if not (p_lat between -90 and 90 and p_lng between -180 and 180 and p_target_lat between -90 and 90 and p_target_lng between -180 and 180) then raise exception 'Invalid coordinates'; end if;
 if p_round <> (select count(*)+1 from public.rounds where game_id=p_game and finished) then raise exception 'Invalid round'; end if;
 insert into public.rounds(game_id,round_number,target_lat,target_lng) values(p_game,p_round,p_target_lat,p_target_lng) on conflict do nothing;
 select * into r from public.rounds where game_id=p_game and round_number=p_round;
 select count(*)+1 into n from public.guesses where game_id=p_game and round_number=p_round;
 if r.finished or n>6 then raise exception 'Round finished'; end if;
 km := 12742*asin(sqrt(least(1.0,power(sin(radians(r.target_lat-p_lat)/2),2)+cos(radians(p_lat))*cos(radians(r.target_lat))*power(sin(radians(r.target_lng-p_lng)/2),2))));
 insert into public.guesses(game_id,round_number,attempt,latitude,longitude,distance_km) values(p_game,p_round,n,p_lat,p_lng,km);
 finished_now := km<=1 or n=6;
 if finished_now then
 pts := case when km<=1 then (array[5000,4000,3000,2000,1000,500])[n] else 0 end;
 update public.rounds set finished=true,score=pts where game_id=p_game and round_number=p_round;
 update public.games set total_score=total_score+pts,completed_at=case when p_round=5 then now() else null end where id=p_game;
 end if;
end; $$;
-- Pseudonymous public leaderboard; no email addresses exposed.
create function public.leaderboard(p_period text) returns table(player text,score integer) language sql security definer set search_path='' as $$
 select 'Oyuncu-'||left(md5(g.user_id::text),10),max(g.total_score) from public.games g where g.completed_at is not null and (p_period='all' or (p_period='week' and g.completed_at>=now()-interval '7 days') or (p_period='day' and g.completed_at>=now()-interval '24 hours')) group by g.user_id order by max(g.total_score) desc limit 50;
$$;
revoke all on function public.start_game(text) from public;
revoke all on function public.record_guess(uuid,integer,double precision,double precision,double precision,double precision) from public;
revoke all on function public.leaderboard(text) from public;
grant execute on function public.start_game(text),public.record_guess(uuid,integer,double precision,double precision,double precision,double precision) to authenticated;
grant execute on function public.leaderboard(text) to anon,authenticated;
