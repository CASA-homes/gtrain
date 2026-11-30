-- Self-serve account deletion (App Store 5.1.1(v), Google Play account-deletion policy) and profile name.
--
-- Deleting an account removes the login, league memberships (the club goes back to "no coach yet"), invites,
-- watchlist, notifications and the user's own posts (listings, offers, wishlist, desk notes). League records stay
-- but lose the name on them: chat, news, fines and trade decisions.

-- League records: keep the row, drop the author.
alter table chat_messages alter column created_by drop not null;
alter table news alter column created_by drop not null;
alter table fines alter column created_by drop not null;
alter table chat_messages drop constraint chat_messages_created_by_fkey, add constraint chat_messages_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;
alter table news drop constraint news_created_by_fkey, add constraint news_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;
alter table fines drop constraint fines_created_by_fkey, add constraint fines_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;
alter table trades drop constraint trades_decided_by_fkey, add constraint trades_decided_by_fkey foreign key (decided_by) references auth.users(id) on delete set null;

-- The user's own posts go with them.
alter table listings drop constraint listings_created_by_fkey, add constraint listings_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;
alter table offers drop constraint offers_created_by_fkey, add constraint offers_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;
alter table listing_comments drop constraint listing_comments_created_by_fkey, add constraint listing_comments_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;
alter table wishes drop constraint wishes_created_by_fkey, add constraint wishes_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;
alter table wish_replies drop constraint wish_replies_created_by_fkey, add constraint wish_replies_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;
alter table desks drop constraint desks_created_by_fkey, add constraint desks_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;
alter table desk_comments drop constraint desk_comments_created_by_fkey, add constraint desk_comments_created_by_fkey foreign key (created_by) references auth.users(id) on delete cascade;

-- What deleting would affect, for the confirm step: leagues where you're the only commish and others play.
create or replace function public.my_account_blockers() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('league', l.name, 'id', l.id)), '[]'::jsonb)
    from members m join leagues l on l.id = m.league_id
   where m.user_id = auth.uid() and m.is_commish
     and not exists (select 1 from members o where o.league_id = m.league_id and o.is_commish and o.user_id <> auth.uid())
     and exists (select 1 from members o where o.league_id = m.league_id and o.user_id <> auth.uid());
$$;
revoke all on function public.my_account_blockers() from public, anon;
grant execute on function public.my_account_blockers() to authenticated;

-- Delete the signed-in user's account. Refused while they're the only commish of a league others play in.
create or replace function public.delete_my_account() returns text language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); em text; blocked jsonb;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  blocked := public.my_account_blockers();
  if jsonb_array_length(blocked) > 0 then
    raise exception 'You''re the only commish of %. Make another coach commish first.', (select string_agg(x ->> 'league', ', ') from jsonb_array_elements(blocked) x);
  end if;
  select lower(email) into em from auth.users where id = uid;
  delete from allowed_emails where lower(email) = em;   -- so signing up again doesn't re-join a club automatically
  update leagues set created_by = null where created_by = uid;
  delete from auth.users where id = uid;                 -- everything else cascades or is set null
  return 'deleted';
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Profile: the name other coaches see, in every league you're in.
create or replace function public.set_my_name(n text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v text := nullif(btrim(regexp_replace(coalesce(n, ''), '\s+', ' ', 'g')), '');
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if v is not null and length(v) > 40 then raise exception 'Keep it to 40 characters or fewer'; end if;
  update members set display_name = v where user_id = auth.uid();
end $$;
revoke all on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;
