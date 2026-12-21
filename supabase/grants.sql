-- =====================================================================
--  DROITS D'ACCÈS — à exécuter après schema.sql
--  Les nouveaux projets Supabase ne donnent plus ces droits par défaut :
--  sans eux, les étudiants connectés ne voient aucune donnée.
--  (La sécurité ligne par ligne reste assurée par les policies RLS.)
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Lecture pour les étudiants connectés (filtrée par les policies RLS)
grant select on public.profiles, public.bookings, public.swap_requests, public.pings to authenticated;

-- Actions du site (toutes vérifient les règles côté serveur)
grant execute on function
  public.me_approved(),
  public.me_admin(),
  public.book_slot(int, date, int),
  public.move_booking(int, date, int),
  public.release_booking(),
  public.request_swap(uuid),
  public.respond_swap(uuid, boolean),
  public.cancel_swap(uuid),
  public.send_ping(uuid, text),
  public.set_my_lang(text),
  public.save_push_subscription(text, text, text),
  public.remove_push_subscription(text),
  public.admin_set_status(uuid, text),
  public.admin_set_admin(uuid, boolean),
  public.admin_reset_password(uuid, text),
  public.admin_delete_user(uuid),
  public.admin_cancel_booking(uuid)
to authenticated;

-- Fonction de notifications (Edge Function, clé serveur)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function public.claim_notifications() to service_role;
revoke execute on function public.claim_notifications() from public, anon, authenticated;
