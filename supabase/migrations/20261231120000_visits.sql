-- How often the site is visited, for the owner's page. One row per page and Singapore day with two numbers, and nothing about who came.
-- A visit is a browser that opens the site after at least 30 minutes away; site/visit.js decides that, and leaves out the owner and moderators.
-- Anyone can call count_visit, as on any public counter, so the numbers are a guide and not proof.
create table public.visits (
  day date not null,
  page text not null check (page ~ '^[a-z0-9-]{1,30}$'),
  visits int not null default 0,          -- visits that started on this page
  views int not null default 0,           -- times it was opened
  primary key (day, page));
-- Where visits come from: a number for each country and day, never joined to a page or a person. ZZ: the country wasn't known.
create table public.visit_countries (
  day date not null,
  country text not null check (country ~ '^[A-Z][A-Z0-9]$'),
  visits int not null default 0,
  primary key (day, country));
alter table public.visits enable row level security;
alter table public.visit_countries enable row level security;
revoke all on public.visits, public.visit_countries from anon, authenticated;

create function public.count_visit(p_page text, p_new boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Singapore')::date;
begin
  if p_page is null or p_page !~ '^[a-z0-9-]{1,30}$' then return; end if;
  -- made-up page names can't fill the table
  if not exists (select from public.visits where day = today and page = p_page) and (select count(*) from public.visits where day = today) >= 60 then return; end if;
  insert into public.visits as v (day, page, visits, views) values (today, p_page, coalesce(p_new, false)::int, 1)
    on conflict (day, page) do update set visits = v.visits + excluded.visits, views = v.views + 1;
end $$;

-- Called once a visit, after count_visit, when Cloudflare has said which country the connection is in (T1 is the Tor network).
create function public.count_country(p_country text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_country is null or p_country !~ '^[A-Z][A-Z0-9]$' then return; end if;
  insert into public.visit_countries as v (day, country, visits) values ((now() at time zone 'Asia/Singapore')::date, p_country, 1)
    on conflict (day, country) do update set visits = v.visits + 1;
end $$;

-- For the owner and moderators: the totals, the last 14 days, and the pages opened most and the countries in 30 days.
create function public.owner_visits() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Singapore')::date;
begin
  perform public.staff_me();
  return (select jsonb_build_object('since', min(day), 'total', coalesce(sum(visits), 0), 'views', coalesce(sum(views), 0),
      'today', coalesce(sum(visits) filter (where day = today), 0), 'week', coalesce(sum(visits) filter (where day > today - 7), 0), 'month', coalesce(sum(visits) filter (where day > today - 30), 0)) from public.visits)
    || jsonb_build_object('days', (select jsonb_agg(jsonb_build_object('day', d::date, 'visits', (select coalesce(sum(visits), 0) from public.visits v where v.day = d::date)) order by d desc)
        from generate_series(greatest(today - 13, coalesce((select min(day) from public.visits), today)), today, interval '1 day') d),
      'pages', coalesce((select jsonb_agg(to_jsonb(x)) from (select page, sum(views) as views from public.visits where day > today - 30 group by page order by 2 desc, 1 limit 10) x), '[]'),
      'countries', coalesce((select jsonb_agg(to_jsonb(x)) from (select country, sum(visits) as visits from public.visit_countries where day > today - 30 group by country order by 2 desc, 1) x), '[]'));
end $$;

revoke execute on function public.count_visit(text, boolean), public.count_country(text), public.owner_visits() from public, anon, authenticated;
grant execute on function public.count_visit(text, boolean), public.count_country(text) to anon, authenticated;
grant execute on function public.owner_visits() to authenticated;
