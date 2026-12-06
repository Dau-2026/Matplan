begin;
alter table public.calendar_events drop constraint calendar_events_repeat_check;
alter table public.calendar_events add constraint calendar_events_repeat_check check(repeat in ('none','daily','weekly','biweekly','monthly','yearly'));
notify pgrst,'reload schema';
commit;
