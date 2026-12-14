begin;
create table public.collections(
 owner uuid primary key default auth.uid() references auth.users on delete cascade,
 version bigint not null default 0
);
create table public.recipes(
 owner uuid default auth.uid() references public.collections on delete cascade,
 id uuid, position integer not null, data jsonb not null check(jsonb_typeof(data)='object' and data->>'id'=id::text),
 primary key(owner,id)
);
create table public.favorites(
 owner uuid default auth.uid(), recipe uuid, primary key(owner,recipe),
 foreign key(owner,recipe) references public.recipes on delete cascade
);
create table public.meal_plan(
 owner uuid default auth.uid(), day date, recipe uuid not null, primary key(owner,day),
 foreign key(owner,recipe) references public.recipes on delete cascade
);
create table public.shopping(
 owner uuid default auth.uid(), recipe uuid, portions int not null check(portions between 1 and 700),
 primary key(owner,recipe), foreign key(owner,recipe) references public.recipes on delete cascade
);
create table public.shopping_checks(
 owner uuid default auth.uid() references public.collections on delete cascade,
 item text, primary key(owner,item)
);
create table public.inbox(
 owner uuid default auth.uid() references public.collections on delete cascade,
 url text, primary key(owner,url)
);
do $$
declare t text;
begin
 foreach t in array array['collections','recipes','favorites','meal_plan','shopping','shopping_checks','inbox'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy own on public.%I for all to authenticated using (owner=(select auth.uid())) with check (owner=(select auth.uid()))',t);
 end loop;
end $$;

create function public.load_kitchen() returns jsonb language sql stable security invoker set search_path=public as $$
 select jsonb_build_object(
 'version',coalesce((select version from collections where owner=auth.uid()),0),
 'recipes',coalesce((select jsonb_agg(data order by position) from recipes where owner=auth.uid()),'[]'),
 'favorites',coalesce((select jsonb_agg(recipe) from favorites where owner=auth.uid()),'[]'),
 'plan',coalesce((select jsonb_object_agg(day,recipe) from meal_plan where owner=auth.uid()),'{}'),
 'shopping',coalesce((select jsonb_object_agg(recipe,portions) from shopping where owner=auth.uid()),'{}'),
 'checked',coalesce((select jsonb_agg(item) from shopping_checks where owner=auth.uid()),'[]'),
 'inbox',coalesce((select jsonb_agg(url) from inbox where owner=auth.uid()),'[]'))
$$;
-- Eine Transaktion pro Änderung. Veraltete Geräte dürfen neuere Daten nicht überschreiben.
create function public.save_kitchen(payload jsonb) returns bigint language plpgsql security invoker set search_path=public as $$
declare rev bigint;
begin
 if (payload->>'owner')::uuid is distinct from auth.uid() then raise exception 'account mismatch'; end if;
 insert into collections(owner) values(auth.uid()) on conflict do nothing;
 update collections set version=version+1 where owner=auth.uid() and version=(payload->>'version')::bigint returning version into rev;
 if rev is null then raise exception 'conflict'; end if;
 delete from recipes where owner=auth.uid();
 delete from shopping_checks where owner=auth.uid();
 delete from inbox where owner=auth.uid();
 insert into recipes(id,position,data) select (value->>'id')::uuid,ordinality,value from jsonb_array_elements(payload->'recipes') with ordinality;
 insert into favorites(recipe) select value::uuid from jsonb_array_elements_text(payload->'favorites');
 insert into meal_plan(day,recipe) select key::date,value::uuid from jsonb_each_text(payload->'plan');
 insert into shopping(recipe,portions) select key::uuid,value::int from jsonb_each_text(payload->'shopping');
 insert into shopping_checks(item) select value from jsonb_array_elements_text(payload->'checked');
 insert into inbox(url) select value from jsonb_array_elements_text(payload->'inbox');
 return rev;
end $$;
revoke all on function public.load_kitchen(), public.save_kitchen(jsonb) from public,anon;
grant execute on function public.load_kitchen(), public.save_kitchen(jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('recipe-images','recipe-images',false,1200000,array['image/jpeg']);
create policy own_recipe_images on storage.objects for all to authenticated
using(bucket_id='recipe-images' and (storage.foldername(name))[1]=auth.uid()::text)
with check(bucket_id='recipe-images' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
