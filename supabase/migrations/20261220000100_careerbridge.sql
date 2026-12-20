-- Only the dedicated server may dispatch fixed operations. No client-supplied SQL.
create schema careerbridge;
revoke all on schema careerbridge from public,anon,authenticated;
create table careerbridge.access_key (fingerprint text primary key);
create table careerbridge.users(email text primary key,role text not null check(role in ('student','employer')),company text not null,verified int not null,salt text,hash text,state text default '{}',revision int default 0);
create table careerbridge.sessions(id text primary key,email text references careerbridge.users on delete cascade,expires bigint);
create table careerbridge.codes(email text primary key, role text, purpose text, salt text, hash text, expires bigint,attempts int);
create table careerbridge.openings(id text primary key, owner text references careerbridge.users, state text, job text, created bigint);
create table careerbridge.applications(id text primary key,opening text references careerbridge.openings,candidate text references careerbridge.users,cv text,note text,stage text,created bigint,updated bigint,notes text default '',meeting text default '',history text default '', unique(opening,candidate));
create table careerbridge.viewed(application text primary key references careerbridge.applications on delete cascade,seen bigint);
create table careerbridge.quota(bucket text primary key, hits int, expires timestamptz);
create index sessions_email on careerbridge.sessions(email);
create index sessions_expiry on careerbridge.sessions(expires);
create index candidate_apps on careerbridge.applications(candidate);
create index company_jobs on careerbridge.openings(owner);
revoke all on all tables in schema careerbridge from anon, authenticated, public;
alter table careerbridge.access_key enable row level security;
alter table careerbridge.users enable row level security;
alter table careerbridge.sessions enable row level security;
alter table careerbridge.openings enable row level security;
alter table careerbridge.applications enable row level security;
alter table careerbridge.viewed enable row level security;
alter table careerbridge.codes enable row level security;
alter table careerbridge.quota enable row level security;

create function careerbridge.dispatch(operation text,args jsonb,credential text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,careerbridge,pg_temp as $$
declare
  response jsonb;
  affected integer;
  rec codes%rowtype;
  nowms bigint := floor(extract(epoch from now())*1000);
  slot jsonb;
begin
  if credential is null or not exists(select 1 from access_key where fingerprint=encode(sha256(convert_to(credential,'UTF8')),'hex')) then
    raise insufficient_privilege using message='Server authentication required';
  end if;
  case operation
    when 'quota' then
      delete from quota where expires < now();
      insert into quota values(args->>0,1,now()+make_interval(secs=>(args->>1)::int))
      on conflict(bucket) do update set hits=quota.hits+1 returning hits into affected;
      return to_jsonb(affected);
    when 'redeem' then
      select * into rec from codes where email=args->>0 for update;
      if not found or rec.attempts<=0 or rec.expires<=nowms or rec.role<>args->>1 or rec.purpose<>args->>2 then return 'false'::jsonb; end if;
      if rec.hash is distinct from encode(sha256(convert_to(rec.salt||(args->>3),'UTF8')),'hex') then
        update codes set attempts=attempts-1 where email=rec.email;
        return 'false'::jsonb;
      end if;
      delete from codes where email=rec.email;
      return 'true'::jsonb;
    when 'mark_read' then
      insert into viewed(application,seen)
      select a.id,max((v->>'at')::bigint) from jsonb_array_elements(args->1) v
      join applications a on a.id=v->>'id' and a.candidate=args->>0
      where nullif(a.history,'')::jsonb @> jsonb_build_array(jsonb_build_object('at',v->'at'))
      group by a.id on conflict(application) do update set seen=greatest(viewed.seen,excluded.seen);
    when 'session' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT email,role,company,verified,revision,state FROM users JOIN sessions USING(email) WHERE id=(args->>0) AND expires>(args->>1)::bigint
      ) r;
      return response;
    when 'prune' then
      DELETE FROM sessions WHERE expires<=(args->>0)::bigint OR id=(args->>1);
    when 'new_session' then
      INSERT INTO sessions VALUES((args->>0),(args->>1),(args->>2)::bigint);
    when 'user' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT email,role,company,verified,revision,state FROM users WHERE email=(args->>0)
      ) r;
      return response;
    when 'register' then
      INSERT INTO users(email,role,company,verified,salt,hash,state) VALUES((args->>0),(args->>1),(args->>2),(args->>3)::bigint,(args->>4),(args->>5),(args->>6)) ON CONFLICT DO NOTHING;
    when 'save_code' then
      delete from codes where expires<=nowms;
      INSERT INTO codes VALUES((args->>0),(args->>1),(args->>2),(args->>3),(args->>4),(args->>5)::bigint,(args->>6)::bigint) ON CONFLICT(email) DO UPDATE SET role=excluded.role,purpose=excluded.purpose,hash=excluded.hash,salt=excluded.salt,expires=excluded.expires,attempts=excluded.attempts WHERE codes.expires<=nowms+540000;
    when 'cancel_code' then
      DELETE FROM codes WHERE email=(args->>0) AND salt=(args->>1);
    when 'credentials' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT salt,hash,role FROM users WHERE email=(args->>0)
      ) r;
      return response;
    when 'reset' then
      delete from sessions where email=args->>3;
      UPDATE users SET salt=(args->>0),hash=(args->>1),verified=(args->>2)::bigint WHERE email=(args->>3);
    when 'verified' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT role FROM users WHERE email=(args->>0) AND verified=1
      ) r;
      return response;
    when 'sync' then
      UPDATE users SET state=(args->>0),revision=revision+1 WHERE email=(args->>1) AND revision=(args->>2)::bigint;
    when 'logout' then
      DELETE FROM sessions WHERE id=(args->>0);
    when 'published' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT job FROM openings WHERE state='Published' AND (coalesce(job::jsonb->>'deadline','')='' OR (job::jsonb->>'deadline')>=current_date::text) ORDER BY created DESC
      ) r;
      return response;
    when 'openings' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT job,state FROM openings WHERE owner=(args->>0) ORDER BY created DESC
      ) r;
      return response;
    when 'applicants' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT a.* FROM applications a JOIN openings o ON o.id=a.opening WHERE o.owner=(args->>0) ORDER BY updated DESC
      ) r;
      return response;
    when 'opening' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT job FROM openings WHERE id=(args->>0) AND owner=(args->>1)
      ) r;
      return response;
    when 'edit' then
      UPDATE openings SET state=(args->>0),job=(args->>1) WHERE id=(args->>2) AND owner=(args->>3);
    when 'publish' then
      INSERT INTO openings VALUES((args->>0),(args->>1),(args->>2),(args->>3),(args->>4)::bigint);
    when 'active' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT id FROM openings WHERE id=(args->>0) AND state='Published' AND (coalesce(job::jsonb->>'deadline','')='' OR (job::jsonb->>'deadline')>=current_date::text)
      ) r;
      return response;
    when 'apply' then
      if not exists(select 1 from openings where id=args->>1 and state='Published' and (coalesce(job::jsonb->>'deadline','')='' or job::jsonb->>'deadline'>=current_date::text) for share) then return '0'::jsonb; end if;
      INSERT INTO applications(id,opening,candidate,cv,note,stage,created,updated) VALUES((args->>0),(args->>1),(args->>2),(args->>3),(args->>4),(args->>5),(args->>6)::bigint,(args->>7)::bigint) ON CONFLICT DO NOTHING;
    when 'submissions' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT a.id,a.stage,a.updated,a.created,a.meeting,a.history,COALESCE((SELECT seen FROM viewed v WHERE v.application=a.id),0) AS "readThrough",o.job FROM applications a JOIN openings o ON o.id=a.opening WHERE a.candidate=(args->>0) ORDER BY a.updated DESC
      ) r;
      return response;
    when 'review' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT a.* FROM applications a JOIN openings o ON o.id=a.opening WHERE a.id=(args->>0) AND o.owner=(args->>1) AND a.stage!='Withdrawn'
      ) r;
      return response;
    when 'job' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT job FROM openings WHERE id=(args->>0)
      ) r;
      return response;
    when 'decision' then

      slot:=nullif(args->>2,'')::jsonb;
      if slot->>'reply' in ('Pending','Accepted') then
        perform pg_advisory_xact_lock(7950321);
        if exists(
          select 1 from applications a join openings o on a.opening=o.id
          join applications current_app on current_app.id=args->>5
          join openings current_job on current_job.id=current_app.opening
          cross join lateral (select nullif(a.meeting,'')::jsonb m) j
          where a.id<>current_app.id and (a.candidate=current_app.candidate or o.owner=current_job.owner)
          and m->>'reply' in ('Pending','Accepted')
          and (m->>'start')::bigint < (slot->>'start')::bigint+60000*(slot->>'minutes')::int
          and (m->>'start')::bigint+60000*(m->>'minutes')::int > (slot->>'start')::bigint
        ) then raise exception 'Slot unavailable'; end if;
      end if;
      UPDATE applications SET stage=(args->>0),notes=(args->>1),meeting=(args->>2),history=(args->>3),updated=(args->>4)::bigint WHERE id=(args->>5) AND updated=(args->>6)::bigint AND stage!='Withdrawn';
    when 'invitation' then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into response from (
        SELECT * FROM applications WHERE id=(args->>0) AND candidate=(args->>1) AND stage='Interviewing'
      ) r;
      return response;
    when 'withdraw' then
      UPDATE applications SET stage='Withdrawn',updated=(args->>0)::bigint,cv='{}',note='',notes='',meeting='',history='' WHERE id=(args->>1) AND candidate=(args->>2);

    else raise exception 'Unknown operation';
  end case;
  get diagnostics affected=row_count;
  return to_jsonb(affected);
end $$;
revoke all on function careerbridge.dispatch(text,jsonb,text) from public,anon,authenticated;
grant usage on schema careerbridge to anon;
grant execute on function careerbridge.dispatch(text,jsonb,text) to anon;
create function public.careerbridge(operation text,args jsonb,credential text)
returns jsonb language sql security invoker set search_path='' as $$
  select careerbridge.dispatch(operation,args,credential)
$$;
revoke all on function public.careerbridge(text,jsonb,text) from public,authenticated;
grant execute on function public.careerbridge(text,jsonb,text) to anon;
notify pgrst, 'reload schema';
