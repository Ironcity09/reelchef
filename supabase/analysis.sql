begin;
create table if not exists public.reelchef_usage (
 owner uuid references auth.users on delete cascade, day date, used integer not null,
 primary key(owner,day)
);
create table if not exists public.reelchef_results (
 owner uuid references auth.users on delete cascade, fingerprint text, answer jsonb,
 started timestamptz not null default now(), primary key(owner,fingerprint)
);
alter table public.reelchef_usage enable row level security;
alter table public.reelchef_results enable row level security;
revoke all on public.reelchef_usage, public.reelchef_results from public, anon, authenticated;
grant select,insert,update,delete on public.reelchef_usage, public.reelchef_results to service_role;
create or replace function public.reelchef_claim(who uuid, digest_key text, cap integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare cached jsonb; stamp timestamptz; today date := (now() at time zone 'UTC')::date;
begin
 perform pg_advisory_xact_lock(hashtextextended(who::text,0));
 select answer,started into cached,stamp from public.reelchef_results where owner=who and fingerprint=digest_key;
 if cached is not null then return jsonb_build_object('cached',cached); end if;
 if stamp > now()-interval '2 minutes' then return '{"busy":true}'; end if;
 if cap is null or cap<1 then return '{"limited":true}'; end if;
 insert into public.reelchef_usage values(who,today,1)
 on conflict(owner,day) do update set used=reelchef_usage.used+1 where reelchef_usage.used<cap;
 if not found then return '{"limited":true}'; end if;
 insert into public.reelchef_results(owner,fingerprint) values(who,digest_key)
 on conflict(owner,fingerprint) do update set started=now();
 return '{"ok":true}';
end $$;
revoke all on function public.reelchef_claim(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.reelchef_claim(uuid,text,integer) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('reelchef-temp','reelchef-temp',false,12000000,array['video/mp4','video/quicktime','video/mov','image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
do $$ begin
 if exists(select from storage.buckets where id='reelchef-temp' and public) then raise exception 'Bucket muss privat sein'; end if;
 if not exists(select from pg_policies where schemaname='storage' and tablename='objects' and policyname='reelchef_temp_owner') then
 create policy reelchef_temp_owner on storage.objects for all to authenticated
 using(bucket_id='reelchef-temp' and (storage.foldername(name))[1]=auth.uid()::text)
 with check(bucket_id='reelchef-temp' and (storage.foldername(name))[1]=auth.uid()::text);
 end if;
end $$;
commit;
