create index if not exists visitor_events_type_created_idx
  on public.visitor_events(event_type, created_at desc);

create or replace function public.admin_analytics(days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_days integer := greatest(1, least(days, 365));
  since_date timestamptz;
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  since_date := now() - make_interval(days => requested_days);

  select jsonb_build_object(
    'days', requested_days,
    'totals', jsonb_build_object(
      'page_views', count(*) filter (where event_type = 'page_view'),
      'project_views', count(*) filter (where event_type = 'project_view'),
      'contact_conversions', count(*) filter (where event_type = 'contact_conversion')
    ),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', grouped.day,
        'page_views', grouped.page_views,
        'project_views', grouped.project_views,
        'contact_conversions', grouped.contact_conversions
      ) order by grouped.day)
      from (
        select created_at::date as day,
          count(*) filter (where event_type = 'page_view') as page_views,
          count(*) filter (where event_type = 'project_view') as project_views,
          count(*) filter (where event_type = 'contact_conversion') as contact_conversions
        from public.visitor_events
        where created_at >= since_date
        group by created_at::date
      ) grouped
    ), '[]'::jsonb),
    'pages', coalesce((
      select jsonb_agg(jsonb_build_object('path', grouped.page_path, 'views', grouped.views) order by grouped.views desc)
      from (
        select page_path, count(*) as views
        from public.visitor_events
        where created_at >= since_date and event_type = 'page_view'
        group by page_path
        order by views desc
        limit 10
      ) grouped
    ), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object('slug', grouped.project_slug, 'views', grouped.views) order by grouped.views desc)
      from (
        select project_slug, count(*) as views
        from public.visitor_events
        where created_at >= since_date and event_type = 'project_view' and project_slug is not null
        group by project_slug
        order by views desc
        limit 10
      ) grouped
    ), '[]'::jsonb),
    'referrals', coalesce((
      select jsonb_agg(jsonb_build_object('source', grouped.source, 'visits', grouped.visits) order by grouped.visits desc)
      from (
        select coalesce(nullif(referral_source, ''), 'Direct') as source, count(*) as visits
        from public.visitor_events
        where created_at >= since_date and event_type = 'page_view'
        group by coalesce(nullif(referral_source, ''), 'Direct')
        order by visits desc
        limit 10
      ) grouped
    ), '[]'::jsonb)
  ) into result
  from public.visitor_events
  where created_at >= since_date;

  return result;
end;
$$;

revoke all on function public.admin_analytics(integer) from public;
grant execute on function public.admin_analytics(integer) to authenticated;
