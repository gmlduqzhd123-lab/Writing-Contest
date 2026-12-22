-- Only the private writing contest schema. Existing classes switch on their next save.
create table writing_festival.parts (
 room_key text not null references writing_festival.records(key) on delete cascade,
 part text not null, revision bigint not null, data jsonb,
 primary key(room_key,part)
);
create index wf_changes on writing_festival.parts(room_key,revision);
alter table writing_festival.parts enable row level security;
revoke all on writing_festival.parts from public,anon,authenticated;
create policy server_only on writing_festival.parts for all to anon,authenticated using(false) with check(false);
create or replace function writing_festival.store(k text,op text,rev bigint,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r writing_festival.records; s text;
begin
  s:=current_setting('request.headers',true)::jsonb->>'x-wf-key';
  if auth.uid() is not null or s is null or not exists(select 1 from writing_festival.server_keys where digest=encode(sha256(convert_to(s,'UTF8')),'hex')) then
    raise insufficient_privilege using message='Access denied';
  end if;
  if k !~ '^(class|account|image|attempt|example)_[A-Za-z0-9-]{4,100}$' then raise exception 'invalid key'; end if;
  if op='head' then
  return jsonb_build_object('rev',coalesce((select revision from writing_festival.records where key=k),0));
 elsif op='parts' and k like 'class\_%' then
  select * into r from writing_festival.records where key=k for share;
  if not found then return jsonb_build_object('rev',0);end if;
  if not (r.body ? '_wf2') then return jsonb_build_object('rev',r.revision,'value',r.body);end if;
  return jsonb_build_object('rev',r.revision,'patch',coalesce((select jsonb_object_agg(part,data) from writing_festival.parts where room_key=k and revision>rev),'{}'::jsonb));
 elsif op='commit' and k like 'class\_%' then
  if rev=0 then
   insert into writing_festival.records(key,body) values(k,'{"_wf2":true}') on conflict do nothing;
  else
   update writing_festival.records set body='{"_wf2":true}',revision=revision+1,changed=now() where key=k and revision=rev;
  end if;
  if not found then return jsonb_build_object('ok',false);end if;
  insert into writing_festival.parts(room_key,part,revision,data)
  select k,j.key,rev+1,j.value from jsonb_each(payload) j
  on conflict(room_key,part) do update set revision=excluded.revision,data=excluded.data;
  return jsonb_build_object('ok',true);
 elsif op='read' then
    select * into r from writing_festival.records where key=k;
    if not found then return jsonb_build_object('rev',0); end if;
    return jsonb_build_object('rev',r.revision,'value',r.body);
  elsif op='delete' then
    delete from writing_festival.records where key=k and revision=rev;
  elsif op='write' and rev=0 then
    insert into writing_festival.records(key,body) values(k,payload) on conflict do nothing;
  elsif op='write' then
    update writing_festival.records set body=payload,revision=revision+1,changed=now() where key=k and revision=rev and not (body ? '_wf2');
  else raise exception 'invalid op'; end if;
  return jsonb_build_object('ok',found);
end $$;
