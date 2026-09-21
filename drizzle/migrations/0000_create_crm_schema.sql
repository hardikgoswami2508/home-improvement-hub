-- ============ helpers ============
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create type public.app_role as enum ('admin','staff');

-- ============ profiles (staff directory) ============
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,
  full_name text not null,
  email text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select to authenticated using (true);
create policy "profiles insert" on public.profiles for insert to authenticated with check (true);
create policy "profiles update" on public.profiles for update to authenticated using (true);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- ============ roles ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- ============ sequences ============
create sequence public.customer_seq start 1001;
create sequence public.enquiry_seq start 1001;
create sequence public.quote_seq start 1001;
create sequence public.job_seq start 1001;

-- ============ customers ============
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('CUS-' || nextval('public.customer_seq')),
  first_name text not null,
  last_name text not null,
  company_name text,
  phone text,
  mobile text,
  email text,
  address text,
  postcode text,
  property_type text,
  notes text,
  status text not null default 'New' check (status in ('New','Active','Quoted','Customer','Completed','Lost')),
  lead_source text check (lead_source in ('Website','Phone','Email','Facebook','Google','Referral','Existing Customer','Other')),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.customers to authenticated;
grant all on public.customers to service_role;
alter table public.customers enable row level security;
create policy "customers read" on public.customers for select to authenticated using (true);
create policy "customers insert" on public.customers for insert to authenticated with check (true);
create policy "customers update" on public.customers for update to authenticated using (true);
create policy "customers delete" on public.customers for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger customers_updated before update on public.customers for each row execute function public.set_updated_at();

-- ============ products ============
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  description text,
  base_price numeric(12,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "products read" on public.products for select to authenticated using (true);
create policy "products admin write" on public.products for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "products admin update" on public.products for update to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "products admin delete" on public.products for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();

-- ============ enquiries ============
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('ENQ-' || nextval('public.enquiry_seq')),
  customer_id uuid not null references public.customers(id) on delete cascade,
  received_at date not null default current_date,
  source text check (source in ('Website','Phone','Email','Facebook','Google','Referral','Existing Customer','Other')),
  product_required text,
  description text,
  estimated_value numeric(12,2) default 0,
  status text not null default 'New' check (status in ('New','Contacted','Appointment Booked','Survey Completed','Quote Sent','Follow-up','Won','Lost')),
  assigned_to uuid references public.profiles(id) on delete set null,
  next_follow_up date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.enquiries to authenticated;
grant all on public.enquiries to service_role;
alter table public.enquiries enable row level security;
create policy "enq read" on public.enquiries for select to authenticated using (true);
create policy "enq insert" on public.enquiries for insert to authenticated with check (true);
create policy "enq update" on public.enquiries for update to authenticated using (true);
create policy "enq delete" on public.enquiries for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger enq_updated before update on public.enquiries for each row execute function public.set_updated_at();

-- ============ appointments ============
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  appt_date date not null,
  start_time time not null default '09:00',
  end_time time not null default '10:00',
  appt_type text not null default 'Site Visit' check (appt_type in ('Initial Consultation','Site Visit','Measurement','Survey','Installation','Follow-up','Other')),
  assigned_to uuid references public.profiles(id) on delete set null,
  address text,
  notes text,
  status text not null default 'Scheduled' check (status in ('Scheduled','Confirmed','Completed','Cancelled','Rescheduled','No Show')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.appointments to authenticated;
grant all on public.appointments to service_role;
alter table public.appointments enable row level security;
create policy "appt read" on public.appointments for select to authenticated using (true);
create policy "appt insert" on public.appointments for insert to authenticated with check (true);
create policy "appt update" on public.appointments for update to authenticated using (true);
create policy "appt delete" on public.appointments for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger appt_updated before update on public.appointments for each row execute function public.set_updated_at();

-- ============ quotes ============
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique default ('QUO-' || nextval('public.quote_seq')),
  customer_id uuid not null references public.customers(id) on delete cascade,
  enquiry_id uuid references public.enquiries(id) on delete set null,
  quote_date date not null default current_date,
  valid_until date,
  salesperson_id uuid references public.profiles(id) on delete set null,
  property_address text,
  discount numeric(12,2) not null default 0,
  vat_rate numeric(5,2) not null default 20,
  subtotal numeric(12,2) not null default 0,
  vat_amount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  notes text,
  terms text,
  status text not null default 'Draft' check (status in ('Draft','Sent','Viewed','Follow-up Required','Accepted','Rejected','Expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.quotes to authenticated;
grant all on public.quotes to service_role;
alter table public.quotes enable row level security;
create policy "quote read" on public.quotes for select to authenticated using (true);
create policy "quote insert" on public.quotes for insert to authenticated with check (true);
create policy "quote update" on public.quotes for update to authenticated using (true);
create policy "quote delete" on public.quotes for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger quote_updated before update on public.quotes for each row execute function public.set_updated_at();

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  quantity numeric(10,2) not null default 1,
  unit_price numeric(12,2) not null default 0,
  line_total numeric(12,2) not null default 0,
  position int not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.quote_items to authenticated;
grant all on public.quote_items to service_role;
alter table public.quote_items enable row level security;
create policy "qi read" on public.quote_items for select to authenticated using (true);
create policy "qi write" on public.quote_items for insert to authenticated with check (true);
create policy "qi update" on public.quote_items for update to authenticated using (true);
create policy "qi delete" on public.quote_items for delete to authenticated using (true);

-- ============ follow ups ============
create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  quote_id uuid references public.quotes(id) on delete set null,
  due_date date not null,
  follow_up_type text not null default 'Phone Call' check (follow_up_type in ('Phone Call','Email','WhatsApp','Site Visit','Quote Follow-up','General')),
  assigned_to uuid references public.profiles(id) on delete set null,
  notes text,
  status text not null default 'Pending' check (status in ('Pending','Completed','Rescheduled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.follow_ups to authenticated;
grant all on public.follow_ups to service_role;
alter table public.follow_ups enable row level security;
create policy "fu read" on public.follow_ups for select to authenticated using (true);
create policy "fu insert" on public.follow_ups for insert to authenticated with check (true);
create policy "fu update" on public.follow_ups for update to authenticated using (true);
create policy "fu delete" on public.follow_ups for delete to authenticated using (true);
create trigger fu_updated before update on public.follow_ups for each row execute function public.set_updated_at();

-- ============ jobs ============
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_number text not null unique default ('JOB-' || nextval('public.job_seq')),
  customer_id uuid not null references public.customers(id) on delete cascade,
  quote_id uuid references public.quotes(id) on delete set null,
  property_address text,
  install_date date,
  installer_id uuid references public.profiles(id) on delete set null,
  status text not null default 'Awaiting Scheduling' check (status in ('Awaiting Scheduling','Scheduled','Materials Ordered','Ready for Installation','Installation In Progress','Completed','Cancelled')),
  notes text,
  total_value numeric(12,2) not null default 0,
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;
create policy "job read" on public.jobs for select to authenticated using (true);
create policy "job insert" on public.jobs for insert to authenticated with check (true);
create policy "job update" on public.jobs for update to authenticated using (true);
create policy "job delete" on public.jobs for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger job_updated before update on public.jobs for each row execute function public.set_updated_at();

create table public.job_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  quantity numeric(10,2) not null default 1,
  unit_price numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.job_items to authenticated;
grant all on public.job_items to service_role;
alter table public.job_items enable row level security;
create policy "ji read" on public.job_items for select to authenticated using (true);
create policy "ji write" on public.job_items for insert to authenticated with check (true);
create policy "ji update" on public.job_items for update to authenticated using (true);
create policy "ji delete" on public.job_items for delete to authenticated using (true);

-- ============ notes ============
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade,
  entity_type text not null default 'customer',
  entity_id uuid,
  body text not null,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.notes to authenticated;
grant all on public.notes to service_role;
alter table public.notes enable row level security;
create policy "notes read" on public.notes for select to authenticated using (true);
create policy "notes insert" on public.notes for insert to authenticated with check (true);
create policy "notes delete" on public.notes for delete to authenticated using (true);

-- ============ activity logs ============
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  detail text,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
grant select, insert on public.activity_logs to authenticated;
grant all on public.activity_logs to service_role;
alter table public.activity_logs enable row level security;
create policy "log read" on public.activity_logs for select to authenticated using (true);
create policy "log insert" on public.activity_logs for insert to authenticated with check (true);

-- ============ notifications ============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  title text not null,
  body text,
  link text,
  kind text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "notif read" on public.notifications for select to authenticated using (true);
create policy "notif insert" on public.notifications for insert to authenticated with check (true);
create policy "notif update" on public.notifications for update to authenticated using (true);

-- ============ company settings ============
create table public.company_settings (
  id uuid primary key default gen_random_uuid(),
  company_name text not null default 'Hartley & Sons Glazing',
  address text,
  phone text,
  email text,
  vat_number text,
  vat_rate numeric(5,2) not null default 20,
  default_terms text,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.company_settings to authenticated;
grant all on public.company_settings to service_role;
alter table public.company_settings enable row level security;
create policy "settings read" on public.company_settings for select to authenticated using (true);
create policy "settings admin update" on public.company_settings for update to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "settings admin insert" on public.company_settings for insert to authenticated with check (public.has_role(auth.uid(),'admin'));

insert into public.company_settings (company_name, address, phone, email, vat_number, default_terms)
values ('Hartley & Sons Glazing', 'Unit 4, Brookfield Ind. Estate, Leeds LS11 8QT', '0113 496 2210', 'office@hartleyglazing.co.uk', 'GB 412 9987 55',
'Payment terms: 30% deposit on order, balance on completion. All installations carry a 10-year insurance-backed guarantee. Prices valid for 30 days from the quote date.');

-- ============ demo staff ============
insert into public.profiles (id, full_name, email, phone) values
 ('a0000000-0000-4000-8000-000000000001','David Hartley','david@hartleyglazing.co.uk','07700 900101'),
 ('a0000000-0000-4000-8000-000000000002','Sarah Hartley','sarah@hartleyglazing.co.uk','07700 900102'),
 ('a0000000-0000-4000-8000-000000000003','Mark Ellis','mark@hartleyglazing.co.uk','07700 900103');

-- ============ products ============
insert into public.products (id, name, category, description, base_price) values
 ('b0000000-0000-4000-8000-000000000001','uPVC Windows','Windows','A-rated double glazed uPVC casement windows, supplied and fitted.',495),
 ('b0000000-0000-4000-8000-000000000002','Aluminium Windows','Windows','Slim-framed aluminium windows with thermal break.',720),
 ('b0000000-0000-4000-8000-000000000003','Composite Doors','Doors','48mm solid core composite front door with multipoint locking.',1250),
 ('b0000000-0000-4000-8000-000000000004','uPVC Doors','Doors','uPVC back or side door, choice of panel and glazing.',780),
 ('b0000000-0000-4000-8000-000000000005','Aluminium Doors','Doors','Contemporary aluminium single door.',1480),
 ('b0000000-0000-4000-8000-000000000006','Bi-fold Doors','Doors','Aluminium bi-fold doors, price per leaf.',1150),
 ('b0000000-0000-4000-8000-000000000007','Sliding Doors','Doors','Inline sliding patio doors, 2 pane.',2100),
 ('b0000000-0000-4000-8000-000000000008','French Doors','Doors','uPVC French doors with side lights available.',1390),
 ('b0000000-0000-4000-8000-000000000009','Conservatories','Extensions','Edwardian or Victorian conservatory, fully fitted.',9850),
 ('b0000000-0000-4000-8000-000000000010','Roof Lanterns','Extensions','Aluminium roof lantern with self-cleaning glass.',2450),
 ('b0000000-0000-4000-8000-000000000011','Glass Replacement','Repairs','Replacement of failed or misted double glazed units.',110),
 ('b0000000-0000-4000-8000-000000000012','Repairs','Repairs','Handles, hinges, locks and general window repairs.',85);

-- ============ customers ============
insert into public.customers (id, first_name, last_name, company_name, phone, mobile, email, address, postcode, property_type, status, lead_source, assigned_to, notes, created_at) values
 ('c0000000-0000-4000-8000-000000000001','Emma','Whitfield',null,'0113 271 4432','07812 445120','emma.whitfield@gmail.com','14 Hollybank Avenue, Horsforth, Leeds','LS18 4QP','Semi-detached','Quoted','Website','a0000000-0000-4000-8000-000000000002','Wants anthracite grey frames front only.', now() - interval '26 days'),
 ('c0000000-0000-4000-8000-000000000002','Raj','Patel',null,'0113 288 7712','07905 221877','raj.patel@outlook.com','5 Meanwood Grove, Leeds','LS6 4LT','Terraced','Customer','Referral','a0000000-0000-4000-8000-000000000001','Repeat customer, rear doors done 2023.', now() - interval '52 days'),
 ('c0000000-0000-4000-8000-000000000003','Claire','Donnelly','Donnelly Lettings','0113 245 9001','07766 112390','claire@donnellylettings.co.uk','Suite 2, 88 Kirkstall Road, Leeds','LS3 1HD','Flat','Active','Google','a0000000-0000-4000-8000-000000000002','Manages 6 rental flats, phased replacement.', now() - interval '18 days'),
 ('c0000000-0000-4000-8000-000000000004','Tom','Braithwaite',null,'01943 876120','07443 908112','tbraithwaite@btinternet.com','Rose Cottage, Moor Lane, Ilkley','LS29 8RT','Detached','Quoted','Facebook','a0000000-0000-4000-8000-000000000001','Conservation area - timber effect required.', now() - interval '12 days'),
 ('c0000000-0000-4000-8000-000000000005','Nicola','Frith',null,'0113 239 4471','07881 335221','nicola.frith@gmail.com','27 Lidgett Lane, Roundhay, Leeds','LS8 1PL','Detached','New','Website','a0000000-0000-4000-8000-000000000003','Enquiry about bi-folds to rear.', now() - interval '4 days'),
 ('c0000000-0000-4000-8000-000000000006','Gareth','Pryce',null,'0113 256 1180','07914 662001','gareth.pryce@hotmail.co.uk','3 Beechwood Terrace, Pudsey','LS28 7DA','Terraced','Completed','Phone','a0000000-0000-4000-8000-000000000001','Job completed, very happy - asked for referral cards.', now() - interval '95 days'),
 ('c0000000-0000-4000-8000-000000000007','Alison','Kerr',null,'01924 388120','07533 209871','alison.kerr@gmail.com','41 Thornhill Road, Dewsbury','WF12 0JJ','Semi-detached','Active','Email','a0000000-0000-4000-8000-000000000002','Two misted units in kitchen.', now() - interval '9 days'),
 ('c0000000-0000-4000-8000-000000000008','Michael','Ogundele',null,'0113 277 9932','07802 114556','m.ogundele@yahoo.co.uk','9 Sandhill Oval, Alwoodley, Leeds','LS17 8EB','Detached','Quoted','Referral','a0000000-0000-4000-8000-000000000001','Full house of windows, budget conscious.', now() - interval '22 days'),
 ('c0000000-0000-4000-8000-000000000009','Helen','Marsden',null,'01132 668421','07711 445902','helen.marsden@gmail.com','62 Otley Old Road, Cookridge, Leeds','LS16 6HQ','Bungalow','Customer','Website','a0000000-0000-4000-8000-000000000002','Deposit paid for conservatory.', now() - interval '40 days'),
 ('c0000000-0000-4000-8000-000000000010','Stuart','Harrington','Harrington Builders','0113 202 5590','07890 223114','stuart@harringtonbuilders.co.uk','Yard 6, Gelderd Road, Leeds','LS12 6BT','Commercial','Active','Existing Customer','a0000000-0000-4000-8000-000000000001','Trade pricing agreed at 12%.', now() - interval '65 days'),
 ('c0000000-0000-4000-8000-000000000011','Priya','Sharma',null,'0113 293 8871','07949 001223','priya.sharma@gmail.com','18 Chapel Allerton Gardens, Leeds','LS7 4JQ','Semi-detached','Lost','Facebook','a0000000-0000-4000-8000-000000000003','Went with a cheaper local fitter.', now() - interval '48 days'),
 ('c0000000-0000-4000-8000-000000000012','Brian','Cowley',null,'01274 556012','07700 883120','briancowley@sky.com','7 Highgate Road, Bradford','BD9 5NG','Terraced','New','Phone','a0000000-0000-4000-8000-000000000003','Front door only, wants composite.', now() - interval '2 days'),
 ('c0000000-0000-4000-8000-000000000013','Louise','Ainsworth',null,'0113 250 7741','07866 330112','l.ainsworth@gmail.com','33 Woodhall Park Avenue, Stanningley','LS28 7HG','Semi-detached','Active','Google','a0000000-0000-4000-8000-000000000002','Survey booked for rear French doors.', now() - interval '7 days'),
 ('c0000000-0000-4000-8000-000000000014','Desmond','Clarke',null,'0113 262 4410','07523 118990','des.clarke@outlook.com','120 Harehills Lane, Leeds','LS8 5BE','Terraced','Quoted','Website','a0000000-0000-4000-8000-000000000001','Six windows, awaiting decision.', now() - interval '15 days'),
 ('c0000000-0000-4000-8000-000000000015','Fiona','Ramsay',null,'01977 660112','07980 442310','fiona.ramsay@gmail.com','2 The Paddock, Castleford','WF10 4NX','Detached','Customer','Referral','a0000000-0000-4000-8000-000000000002','Roof lantern install scheduled.', now() - interval '33 days');

-- ============ enquiries ============
insert into public.enquiries (customer_id, received_at, source, product_required, description, estimated_value, status, assigned_to, next_follow_up, notes) values
 ('c0000000-0000-4000-8000-000000000005', current_date - 4,'Website','Bi-fold Doors','3.6m aluminium bi-fold to rear of kitchen extension.',6200,'New','a0000000-0000-4000-8000-000000000003', current_date,'Requested a morning call.'),
 ('c0000000-0000-4000-8000-000000000012', current_date - 2,'Phone','Composite Doors','Replacement front door, anthracite, obscure glass.',1450,'Contacted','a0000000-0000-4000-8000-000000000003', current_date + 2,'Sending brochure by post.'),
 ('c0000000-0000-4000-8000-000000000013', current_date - 7,'Google','French Doors','French doors to rear lounge plus side panels.',2300,'Appointment Booked','a0000000-0000-4000-8000-000000000002', current_date + 1,'Survey booked Thursday.'),
 ('c0000000-0000-4000-8000-000000000001', current_date - 26,'Website','uPVC Windows','Front elevation - 5 windows, anthracite grey.',3900,'Quote Sent','a0000000-0000-4000-8000-000000000002', current_date - 1,'Chase quote response.'),
 ('c0000000-0000-4000-8000-000000000004', current_date - 12,'Facebook','Aluminium Windows','Timber-effect frames, conservation approval needed.',8400,'Survey Completed','a0000000-0000-4000-8000-000000000001', current_date + 3,'Awaiting planning confirmation.'),
 ('c0000000-0000-4000-8000-000000000008', current_date - 22,'Referral','uPVC Windows','Whole house - 11 windows and 1 door.',7600,'Follow-up','a0000000-0000-4000-8000-000000000001', current_date - 3,'Left voicemail twice.'),
 ('c0000000-0000-4000-8000-000000000007', current_date - 9,'Email','Glass Replacement','Two misted units in kitchen, 900x1200.',240,'Contacted','a0000000-0000-4000-8000-000000000002', current_date + 5,'Needs measurements confirmed.'),
 ('c0000000-0000-4000-8000-000000000009', current_date - 40,'Website','Conservatories','Edwardian conservatory 3.5m x 3m with dwarf wall.',12400,'Won','a0000000-0000-4000-8000-000000000002', null,'Deposit received.'),
 ('c0000000-0000-4000-8000-000000000011', current_date - 48,'Facebook','uPVC Doors','Back door replacement.',820,'Lost','a0000000-0000-4000-8000-000000000003', null,'Lost on price.'),
 ('c0000000-0000-4000-8000-000000000014', current_date - 15,'Website','uPVC Windows','Six windows to front and side.',4100,'Quote Sent','a0000000-0000-4000-8000-000000000001', current_date,'Quote emailed, follow up today.');

-- ============ appointments ============
insert into public.appointments (customer_id, appt_date, start_time, end_time, appt_type, assigned_to, address, notes, status) values
 ('c0000000-0000-4000-8000-000000000005', current_date,'09:30','10:30','Initial Consultation','a0000000-0000-4000-8000-000000000003','27 Lidgett Lane, Roundhay, Leeds','Bring bi-fold samples.','Confirmed'),
 ('c0000000-0000-4000-8000-000000000013', current_date,'14:00','15:00','Survey','a0000000-0000-4000-8000-000000000002','33 Woodhall Park Avenue, Stanningley','Measure rear opening.','Scheduled'),
 ('c0000000-0000-4000-8000-000000000012', current_date + 1,'11:00','11:45','Site Visit','a0000000-0000-4000-8000-000000000003','7 Highgate Road, Bradford','Door colour options.','Scheduled'),
 ('c0000000-0000-4000-8000-000000000004', current_date + 3,'10:00','12:00','Measurement','a0000000-0000-4000-8000-000000000001','Rose Cottage, Moor Lane, Ilkley','Conservation detail photos needed.','Confirmed'),
 ('c0000000-0000-4000-8000-000000000008', current_date + 5,'13:30','14:30','Follow-up','a0000000-0000-4000-8000-000000000001','9 Sandhill Oval, Alwoodley, Leeds','Discuss phased payment.','Scheduled'),
 ('c0000000-0000-4000-8000-000000000015', current_date + 8,'08:00','16:00','Installation','a0000000-0000-4000-8000-000000000003','2 The Paddock, Castleford','Roof lantern - 2 fitters.','Confirmed'),
 ('c0000000-0000-4000-8000-000000000009', current_date + 12,'08:00','17:00','Installation','a0000000-0000-4000-8000-000000000001','62 Otley Old Road, Cookridge, Leeds','Conservatory base first day.','Scheduled'),
 ('c0000000-0000-4000-8000-000000000001', current_date - 6,'15:00','16:00','Survey','a0000000-0000-4000-8000-000000000002','14 Hollybank Avenue, Horsforth, Leeds','Completed, quote prepared.','Completed'),
 ('c0000000-0000-4000-8000-000000000007', current_date - 2,'09:00','09:30','Site Visit','a0000000-0000-4000-8000-000000000002','41 Thornhill Road, Dewsbury','Unit sizes taken.','Completed'),
 ('c0000000-0000-4000-8000-000000000011', current_date - 20,'16:00','17:00','Initial Consultation','a0000000-0000-4000-8000-000000000003','18 Chapel Allerton Gardens, Leeds','Customer cancelled.','Cancelled');

-- ============ quotes ============
insert into public.quotes (id, quote_number, customer_id, quote_date, valid_until, salesperson_id, property_address, discount, vat_rate, subtotal, vat_amount, total, status, notes, terms) values
 ('d0000000-0000-4000-8000-000000000001','QUO-2001','c0000000-0000-4000-8000-000000000001', current_date - 20, current_date + 10,'a0000000-0000-4000-8000-000000000002','14 Hollybank Avenue, Horsforth, Leeds LS18 4QP',150,20,3325,635,3960,'Sent','Anthracite grey outside, white inside.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000002','QUO-2002','c0000000-0000-4000-8000-000000000004', current_date - 10, current_date + 20,'a0000000-0000-4000-8000-000000000001','Rose Cottage, Moor Lane, Ilkley LS29 8RT',0,20,8640,1728,10368,'Follow-up Required','Timber-effect aluminium, conservation spec.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000003','QUO-2003','c0000000-0000-4000-8000-000000000008', current_date - 18, current_date + 12,'a0000000-0000-4000-8000-000000000001','9 Sandhill Oval, Alwoodley, Leeds LS17 8EB',400,20,6225,1165,6990,'Viewed','Whole house replacement, phased over 2 visits.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000004','QUO-2004','c0000000-0000-4000-8000-000000000009', current_date - 35, current_date - 5,'a0000000-0000-4000-8000-000000000002','62 Otley Old Road, Cookridge, Leeds LS16 6HQ',500,20,12300,2360,14160,'Accepted','Edwardian conservatory with dwarf wall.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000005','QUO-2005','c0000000-0000-4000-8000-000000000015', current_date - 28, current_date + 2,'a0000000-0000-4000-8000-000000000002','2 The Paddock, Castleford WF10 4NX',0,20,2450,490,2940,'Accepted','Roof lantern 2000 x 1500.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000006','QUO-2006','c0000000-0000-4000-8000-000000000011', current_date - 45, current_date - 15,'a0000000-0000-4000-8000-000000000003','18 Chapel Allerton Gardens, Leeds LS7 4JQ',0,20,780,156,936,'Rejected','Customer chose another supplier.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000007','QUO-2007','c0000000-0000-4000-8000-000000000014', current_date - 12, current_date + 18,'a0000000-0000-4000-8000-000000000001','120 Harehills Lane, Leeds LS8 5BE',100,20,2870,554,3324,'Sent','Six casement windows.','30% deposit on order, balance on completion.'),
 ('d0000000-0000-4000-8000-000000000008','QUO-2008','c0000000-0000-4000-8000-000000000006', current_date - 88, current_date - 58,'a0000000-0000-4000-8000-000000000001','3 Beechwood Terrace, Pudsey LS28 7DA',0,20,1250,250,1500,'Accepted','Composite front door, installed.','30% deposit on order, balance on completion.');

insert into public.quote_items (quote_id, product_id, description, quantity, unit_price, line_total, position) values
 ('d0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','uPVC casement window - anthracite grey',5,695,3475,1),
 ('d0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000002','Aluminium window - timber effect',8,980,7840,1),
 ('d0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000004','uPVC back door',1,800,800,2),
 ('d0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000001','uPVC casement window - white',11,545,5995,1),
 ('d0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000004','uPVC back door',1,630,630,2),
 ('d0000000-0000-4000-8000-000000000004','b0000000-0000-4000-8000-000000000009','Edwardian conservatory 3.5m x 3.0m',1,11500,11500,1),
 ('d0000000-0000-4000-8000-000000000004','b0000000-0000-4000-8000-000000000008','French doors to conservatory',1,1300,1300,2),
 ('d0000000-0000-4000-8000-000000000005','b0000000-0000-4000-8000-000000000010','Aluminium roof lantern 2000 x 1500',1,2450,2450,1),
 ('d0000000-0000-4000-8000-000000000006','b0000000-0000-4000-8000-000000000004','uPVC back door with cat flap',1,780,780,1),
 ('d0000000-0000-4000-8000-000000000007','b0000000-0000-4000-8000-000000000001','uPVC casement window - white',6,478.33,2870,1),
 ('d0000000-0000-4000-8000-000000000008','b0000000-0000-4000-8000-000000000003','Composite front door - Chartwell green',1,1250,1250,1);

-- ============ follow ups ============
insert into public.follow_ups (customer_id, quote_id, due_date, follow_up_type, assigned_to, notes, status) values
 ('c0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001', current_date,'Quote Follow-up','a0000000-0000-4000-8000-000000000002','Call to check the quote was received.','Pending'),
 ('c0000000-0000-4000-8000-000000000008','d0000000-0000-4000-8000-000000000003', current_date - 3,'Phone Call','a0000000-0000-4000-8000-000000000001','Third attempt - try evening.','Pending'),
 ('c0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000002', current_date + 3,'Site Visit','a0000000-0000-4000-8000-000000000001','Revisit with planning paperwork.','Pending'),
 ('c0000000-0000-4000-8000-000000000014','d0000000-0000-4000-8000-000000000007', current_date,'Email','a0000000-0000-4000-8000-000000000001','Email quote summary again.','Pending'),
 ('c0000000-0000-4000-8000-000000000012',null, current_date + 2,'WhatsApp','a0000000-0000-4000-8000-000000000003','Send door colour photos.','Pending'),
 ('c0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000008', current_date - 30,'General','a0000000-0000-4000-8000-000000000001','Aftercare call completed.','Completed');

-- ============ jobs ============
insert into public.jobs (id, job_number, customer_id, quote_id, property_address, install_date, installer_id, status, notes, total_value, completed_at) values
 ('e0000000-0000-4000-8000-000000000001','JOB-3001','c0000000-0000-4000-8000-000000000009','d0000000-0000-4000-8000-000000000004','62 Otley Old Road, Cookridge, Leeds LS16 6HQ', current_date + 12,'a0000000-0000-4000-8000-000000000001','Scheduled','Base works booked with groundworker.',14160,null),
 ('e0000000-0000-4000-8000-000000000002','JOB-3002','c0000000-0000-4000-8000-000000000015','d0000000-0000-4000-8000-000000000005','2 The Paddock, Castleford WF10 4NX', current_date + 8,'a0000000-0000-4000-8000-000000000003','Materials Ordered','Lantern due in from supplier Friday.',2940,null),
 ('e0000000-0000-4000-8000-000000000003','JOB-3003','c0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000008','3 Beechwood Terrace, Pudsey LS28 7DA', current_date - 80,'a0000000-0000-4000-8000-000000000001','Completed','Signed off, guarantee issued.',1500, current_date - 80),
 ('e0000000-0000-4000-8000-000000000004','JOB-3004','c0000000-0000-4000-8000-000000000002',null,'5 Meanwood Grove, Leeds LS6 4LT',null,'a0000000-0000-4000-8000-000000000003','Awaiting Scheduling','Waiting on customer availability.',1890,null),
 ('e0000000-0000-4000-8000-000000000005','JOB-3005','c0000000-0000-4000-8000-000000000010',null,'Yard 6, Gelderd Road, Leeds LS12 6BT', current_date + 2,'a0000000-0000-4000-8000-000000000001','Ready for Installation','Trade job - 4 commercial units.',3450,null);

insert into public.job_items (job_id, product_id, description, quantity, unit_price) values
 ('e0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000009','Edwardian conservatory 3.5m x 3.0m',1,11500),
 ('e0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000008','French doors to conservatory',1,1300),
 ('e0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000010','Aluminium roof lantern 2000 x 1500',1,2450),
 ('e0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000003','Composite front door - Chartwell green',1,1250),
 ('e0000000-0000-4000-8000-000000000004','b0000000-0000-4000-8000-000000000008','French doors - rear lounge',1,1890),
 ('e0000000-0000-4000-8000-000000000005','b0000000-0000-4000-8000-000000000002','Aluminium commercial window units',4,862.5);

-- ============ activity ============
insert into public.activity_logs (customer_id, entity_type, entity_id, action, detail, created_at) values
 ('c0000000-0000-4000-8000-000000000001','enquiry',null,'Enquiry received','Website enquiry for front windows', now() - interval '26 days'),
 ('c0000000-0000-4000-8000-000000000001','appointment',null,'Survey completed','Measurements taken by Sarah', now() - interval '6 days'),
 ('c0000000-0000-4000-8000-000000000001','quote','d0000000-0000-4000-8000-000000000001','Quote sent','QUO-2001 emailed to customer', now() - interval '20 days'),
 ('c0000000-0000-4000-8000-000000000009','quote','d0000000-0000-4000-8000-000000000004','Quote accepted','Customer accepted QUO-2004', now() - interval '30 days'),
 ('c0000000-0000-4000-8000-000000000009','job','e0000000-0000-4000-8000-000000000001','Job created','JOB-3001 created from QUO-2004', now() - interval '29 days');

insert into public.notes (customer_id, entity_type, body, author_id, created_at) values
 ('c0000000-0000-4000-8000-000000000001','customer','Prefers to be called after 6pm on weekdays.','a0000000-0000-4000-8000-000000000002', now() - interval '19 days'),
 ('c0000000-0000-4000-8000-000000000008','customer','Asked about spreading payments over three months.','a0000000-0000-4000-8000-000000000001', now() - interval '10 days'),
 ('c0000000-0000-4000-8000-000000000009','customer','Deposit of GBP 4,248 received by bank transfer.','a0000000-0000-4000-8000-000000000002', now() - interval '29 days');