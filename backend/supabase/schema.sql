create table if not exists public.loan_catalog (
  slug text primary key,
  category text not null,
  title text not null,
  finder_label text not null,
  image_alt text not null,
  purpose_label text not null,
  purpose_text text not null,
  compare_label text not null,
  compare_text text not null,
  sort_order smallint not null,
  is_published boolean not null default true
);

create table if not exists public.faq_items (
  slug text primary key,
  question text not null,
  answer text not null,
  sort_order smallint not null,
  is_published boolean not null default true
);

create table if not exists public.site_settings (
  setting_key text primary key,
  value jsonb not null
);

alter table public.loan_catalog enable row level security;
alter table public.faq_items enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.loan_catalog, public.faq_items, public.site_settings from anon, authenticated;
grant select on public.loan_catalog, public.faq_items, public.site_settings to anon, authenticated;

drop policy if exists "Public reads published loan catalog" on public.loan_catalog;
create policy "Public reads published loan catalog"
  on public.loan_catalog for select to anon, authenticated
  using (is_published);

drop policy if exists "Public reads published FAQ" on public.faq_items;
create policy "Public reads published FAQ"
  on public.faq_items for select to anon, authenticated
  using (is_published);

drop policy if exists "Public reads illustrative rate" on public.site_settings;
create policy "Public reads illustrative rate"
  on public.site_settings for select to anon, authenticated
  using (setting_key = 'illustrative_annual_rate');

insert into public.loan_catalog (
  slug, category, title, finder_label, image_alt,
  purpose_label, purpose_text, compare_label, compare_text, sort_order
) values
  (
    'pret-scolaire',
    'ÉTUDES & FORMATION',
    'Prêt scolaire',
    'Études et formation',
    'Une élève travaille à son bureau avec ses cahiers ouverts',
    'Pour quoi ?',
    'Aider à financer les frais de scolarité, le matériel, le logement étudiant ou d’autres dépenses liées aux études.',
    'À comparer',
    'Le coût total, le taux, la durée, les modalités de remboursement et les éventuelles conditions de garant ou de différé.',
    1
  ),
  (
    'pret-immobilier',
    'ACHAT D’UN LOGEMENT',
    'Prêt immobilier',
    'Acheter un logement',
    'Une famille profite d’un moment ensemble, symbole d’un nouveau foyer',
    'Pour quoi ?',
    'Financer l’achat d’une résidence principale ou secondaire, et parfois un investissement immobilier.',
    'À comparer',
    'Le taux, la durée, l’apport, les frais, l’assurance et les garanties demandées. Le logement peut servir de garantie selon le contrat.',
    2
  ),
  (
    'pret-hypothecaire',
    'BIEN IMMOBILIER EN GARANTIE',
    'Prêt hypothécaire',
    'Financer avec un bien en garantie',
    'Des personnes échangent autour de documents pour un financement immobilier',
    'Comment ça marche ?',
    'Un bien immobilier que vous possédez peut être donné en garantie du prêt, selon l’offre et l’étude du dossier.',
    'À savoir',
    'En cas de défaut de remboursement, le bien donné en garantie peut être saisi. Faites étudier les risques et les frais avant de signer.',
    3
  ),
  (
    'pret-vehicule',
    'ACHAT D’UN VÉHICULE',
    'Prêt pour véhicule',
    'Acheter un véhicule',
    'Une conductrice au volant, illustrant l’achat et l’usage d’un véhicule',
    'Pour quoi ?',
    'Financer l’achat d’une voiture, d’un deux-roues ou d’un autre véhicule, neuf ou d’occasion.',
    'À comparer',
    'Un crédit affecté est lié à l’achat ; un prêt personnel peut être non affecté. Vérifiez les conditions et le coût total.',
    4
  ),
  (
    'pret-projet',
    'PROJETS PERSONNELS',
    'Prêt pour réaliser un projet',
    'Réaliser un projet',
    'Des amis réunis autour d’un projet et d’un moment partagé',
    'Pour quoi ?',
    'Donner vie à des travaux, un voyage, un événement familial ou un achat important.',
    'À comparer',
    'Le montant emprunté, la mensualité, la durée et le coût total. N’empruntez que si le remboursement est adapté à votre budget.',
    5
  )
on conflict (slug) do nothing;

insert into public.faq_items (slug, question, answer, sort_order) values
  (
    'simulation-gratuite',
    'La simulation est-elle gratuite ?',
    'Oui, la simulation présentée sur cette page est gratuite et sans engagement. Elle donne une estimation indicative, pas une offre de crédit.',
    1
  ),
  (
    'delai-reponse',
    'Quel est le délai pour obtenir une réponse ?',
    'Le délai peut varier selon votre situation et les informations nécessaires à l’étude de votre dossier. Une éventuelle réponse de principe ne vaut pas accord définitif.',
    2
  ),
  (
    'documents',
    'Quels documents peuvent être demandés ?',
    'Des justificatifs d’identité, de domicile et de revenus peuvent notamment être nécessaires. La liste exacte dépend de votre dossier et vous serait communiquée lors de la demande.',
    3
  ),
  (
    'remboursement-anticipe',
    'Puis-je rembourser mon prêt par anticipation ?',
    'Les modalités de remboursement anticipé dépendent du contrat et de la réglementation applicable. Elles doivent être vérifiées dans les conditions contractuelles avant toute décision.',
    4
  ),
  (
    'taux-simulateur',
    'Le résultat du simulateur est-il une offre BoursoBank ?',
    'Non. Il s’agit d’un exemple pédagogique calculé avec un taux hypothétique de {rate}, hors assurance. Il ne reflète pas les conditions réelles et ne garantit pas l’acceptation d’une demande. Consultez le site officiel pour les taux et conditions à jour.',
    5
  )
on conflict (slug) do nothing;

insert into public.site_settings (setting_key, value)
values ('illustrative_annual_rate', '0.022'::jsonb)
on conflict (setting_key) do nothing;
