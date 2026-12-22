-- Dedicated private namespace. Replace __DIGEST__ with SHA-256(WF_SECRET) before provisioning.
create schema writing_festival;
revoke all on schema writing_festival from public, anon, authenticated;
create table writing_festival.records (
  key text primary key, revision bigint not null default 1, body jsonb not null,
  changed timestamptz not null default now()
);
alter table writing_festival.records enable row level security;
revoke all on writing_festival.records from public, anon, authenticated;
create table writing_festival.server_keys (digest text primary key);
alter table writing_festival.server_keys enable row level security;
revoke all on writing_festival.server_keys from public, anon, authenticated;
create policy server_only on writing_festival.records for all to anon, authenticated using (false) with check (false);
create policy server_only on writing_festival.server_keys for all to anon, authenticated using (false) with check (false);
insert into writing_festival.server_keys values ('__DIGEST__');
create function writing_festival.store(k text,op text,rev bigint,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r writing_festival.records; s text;
begin
  s:=current_setting('request.headers',true)::jsonb->>'x-wf-key';
  if auth.uid() is not null or s is null or not exists(select 1 from writing_festival.server_keys where digest=encode(sha256(convert_to(s,'UTF8')),'hex')) then
    raise insufficient_privilege using message='Access denied';
  end if;
  if k !~ '^(class|account|image|attempt|example)_[A-Za-z0-9-]{4,100}$' then raise exception 'invalid key'; end if;
  if op='read' then
    select * into r from writing_festival.records where key=k;
    if not found then return jsonb_build_object('rev',0); end if;
    return jsonb_build_object('rev',r.revision,'value',r.body);
  elsif op='delete' then
    delete from writing_festival.records where key=k and revision=rev;
  elsif op='write' and rev=0 then
    insert into writing_festival.records(key,body) values(k,payload) on conflict do nothing;
  elsif op='write' then
    update writing_festival.records set body=payload,revision=revision+1,changed=now() where key=k and revision=rev;
  else raise exception 'invalid op'; end if;
  return jsonb_build_object('ok',found);
end $$;
revoke all on function writing_festival.store(text,text,bigint,jsonb) from public,authenticated;
grant usage on schema writing_festival to anon;
grant execute on function writing_festival.store(text,text,bigint,jsonb) to anon;
create function public.wf_store(k text,op text,rev bigint,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select writing_festival.store(k,op,rev,payload);
$$;
revoke all on function public.wf_store(text,text,bigint,jsonb) from public,authenticated;
grant execute on function public.wf_store(text,text,bigint,jsonb) to anon;
notify pgrst,'reload schema';
