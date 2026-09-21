grant insert, update, delete on public.user_roles to authenticated;

create policy "admins manage roles" on public.user_roles
  for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

create or replace function public.ensure_profile_and_role(_full_name text, _email text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cnt int;
begin
  if uid is null then return; end if;
  insert into public.profiles (user_id, full_name, email)
  values (uid, coalesce(nullif(_full_name,''), split_part(coalesce(_email,'user@example.com'),'@',1)), _email)
  on conflict (user_id) do update set email = coalesce(excluded.email, public.profiles.email);
  select count(*) into cnt from public.user_roles;
  if not exists (select 1 from public.user_roles where user_id = uid) then
    insert into public.user_roles(user_id, role)
    values (uid, case when cnt = 0 then 'admin'::public.app_role else 'staff'::public.app_role end);
  end if;
end; $$;

grant execute on function public.ensure_profile_and_role(text, text) to authenticated;