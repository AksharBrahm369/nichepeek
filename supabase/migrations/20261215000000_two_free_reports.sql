-- Free tier: two reports per account instead of one.
alter table public.profiles alter column credits set default 2;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, credits, plan)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 2, 'free')
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Give existing free accounts credit for reports that never finished, up to two in total.
update public.profiles p
set credits = greatest(p.credits, 2 - (
  select count(*) from public.reports r where r.user_id = p.id and r.status = 'done'
))
where p.plan = 'free';
