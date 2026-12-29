-- PDF des factures partagées aux clients (lien /i/<jeton>).
-- Bucket privé et sans policy : seul le serveur (clé secrète) y accède.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoice-pdfs', 'invoice-pdfs', false, 4194304, array['application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
