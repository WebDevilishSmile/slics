'use client';

import { useMemo } from 'react';
import { CheckRounded, CloseRounded } from '@mui/icons-material';
import { Autocomplete, Box, Button, Chip, TextField, Typography } from '@mui/material';

import { COMPOSE_EMAIL_FROM_NAME, COMPOSE_EMAIL_MAX_RECIPIENTS, CONTACT_EMAIL } from '@/constants';
import { isEmailAddress } from '@/lib/composedEmail';
import { homeBaseLabel, isDefaultHub } from '@/lib/homeBase';
import { softInputSx, softPressSx, softRaisedSmall, softToggleSx } from '@/components/utility/soft';

// Who an email written on /admin/super/email goes to (ComposeEmail.jsx): any
// number of people, each getting their own copy. Pick accounts by name or
// email (`people`, from getEmailRecipients), type or paste addresses (a
// comma, a space or Enter ends one), or add a whole group with Everyone,
// Admins or Dispatch; pressing a group again takes it back out. `recipients`
// is the list of addresses; `inputValue` is what's typed but not yet a chip,
// which the form also sends when it's an address.
//
// By home building (`person.building`, users.homeBase): "Other buildings" is
// everyone whose building isn't BETPA, the drivers to ask about bringing
// their hub to SLICs; "No building yet" is everyone who hasn't said; and
// "Add a home building" adds one building's people (picking it again takes
// them back out). These aren't in RECIPIENT_GROUP_BUTTONS, so groupOf (the
// Sent list's wording) never names them: such a send reads "N people".

// Up to this many accounts listed at once; typing narrows them.
const PEOPLE_SHOWN = 50;
const SEPARATORS = /[\s,;]+/;

export const RECIPIENT_GROUP_BUTTONS = [
  { key: 'everyone', label: 'Everyone', match: () => true },
  { key: 'admins', label: 'Admins', match: (person) => person.role === 'admin' },
  { key: 'dispatch', label: 'Dispatch', match: (person) => person.role === 'dispatch' },
];

/** The group whose people are exactly these addresses, or null. */
export function groupOf(people, addresses) {
  if (!addresses.length) return null;
  const chosen = new Set(addresses);
  for (const group of RECIPIENT_GROUP_BUTTONS) {
    const members = people.filter(group.match).map((person) => person.email);
    if (members.length === chosen.size && members.every((email) => chosen.has(email))) return group.key;
  }
  return null;
}

const BUILDING_GROUP_BUTTONS = [
  {
    key: 'otherBuildings',
    label: 'Other buildings',
    match: (person) => Boolean(person.building) && !isDefaultHub(person.building.numSlic, person.building.alphaSlic),
  },
  { key: 'noBuilding', label: 'No building yet', match: (person) => !person.building },
];

/** Each home building someone named, with its people, most people first. */
export function buildingsOf(people) {
  const byKey = new Map();
  for (const person of people) {
    if (!person.building) continue;
    const { key } = person.building;
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        label: homeBaseLabel(person.building),
        listed: person.building.listed,
        home: isDefaultHub(person.building.numSlic, person.building.alphaSlic),
        members: [],
      });
    }
    byKey.get(key).members.push(person.email);
  }
  return [...byKey.values()].sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label));
}

export default function EmailRecipients({ people, recipients, setRecipients, inputValue, setInputValue, disabled }) {
  const byEmail = useMemo(() => new Map(people.map((person) => [person.email, person])), [people]);
  const emails = useMemo(() => people.map((person) => person.email), [people]);
  const groups = useMemo(
    () =>
      [...RECIPIENT_GROUP_BUTTONS, ...BUILDING_GROUP_BUTTONS].map((group) => ({
        ...group,
        members: people.filter(group.match).map((person) => person.email),
      })),
    [people],
  );
  const buildings = useMemo(() => buildingsOf(people), [people]);
  const allIn = (members) => members.length > 0 && members.every((email) => recipients.includes(email));

  const add = (addresses) => {
    const clean = addresses.map((address) => address.trim().toLowerCase()).filter(Boolean);
    setRecipients((current) => [...current, ...clean.filter((address) => !current.includes(address))]);
  };

  const toggleGroup = (group) => {
    if (allIn(group.members)) setRecipients((current) => current.filter((email) => !group.members.includes(email)));
    else add(group.members);
  };

  const filterOptions = (options, { inputValue: typed }) => {
    const query = typed.trim().toLowerCase();
    const open = options.filter((email) => !recipients.includes(email));
    const found = query
      ? open.filter((email) => email.includes(query) || (byEmail.get(email)?.name ?? '').toLowerCase().includes(query))
      : open;
    return found.slice(0, PEOPLE_SHOWN);
  };

  const single = recipients.length === 1 && !inputValue.trim() ? byEmail.get(recipients[0]) : null;
  const over = recipients.length > COMPOSE_EMAIL_MAX_RECIPIENTS;
  const helper = over
    ? `${recipients.length} people. One email goes to ${COMPOSE_EMAIL_MAX_RECIPIENTS} at most: Resend’s free plan sends 100 a day, password and sign-up emails included.`
    : recipients.length > 1
      ? `${recipients.length} people, each getting their own copy from ${COMPOSE_EMAIL_FROM_NAME} <${CONTACT_EMAIL}>. Nobody sees the others.`
      : single?.name
        ? `To ${single.name}, from ${COMPOSE_EMAIL_FROM_NAME} <${CONTACT_EMAIL}>. Replies come back to that inbox.`
        : `From ${COMPOSE_EMAIL_FROM_NAME} <${CONTACT_EMAIL}>. Replies come back to that inbox.`;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Autocomplete
        multiple
        freeSolo
        filterSelectedOptions
        options={emails}
        value={recipients}
        onChange={(_event, value) => {
          const next = [];
          for (const item of value) {
            for (const part of String(item).split(SEPARATORS)) {
              const address = part.trim().toLowerCase();
              if (address && !next.includes(address)) next.push(address);
            }
          }
          setRecipients(next);
        }}
        inputValue={inputValue}
        onInputChange={(_event, value, reason) => {
          if (reason === 'reset') return setInputValue('');
          // A pasted list, or an address ended with a comma or a space,
          // becomes chips; the last piece stays typed.
          if (reason === 'input' && SEPARATORS.test(value)) {
            const parts = value.split(SEPARATORS);
            const last = parts.pop();
            add(parts);
            return setInputValue(last);
          }
          setInputValue(value);
        }}
        filterOptions={filterOptions}
        getOptionLabel={(email) => email}
        limitTags={6}
        getLimitTagsText={(more) => `+${more} more`}
        disabled={disabled}
        noOptionsText='No account with that name or email. Press Enter to send to it anyway.'
        renderOption={({ key, ...props }, email) => (
          <Box component='li' key={key} {...props} sx={{ minHeight: '3rem' }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                {byEmail.get(email)?.name || 'No name'}
              </Typography>
              <Typography variant='body2' color='text.secondary' sx={{ overflowWrap: 'anywhere' }}>
                {email}
              </Typography>
            </Box>
          </Box>
        )}
        renderValue={(value, getItemProps) =>
          value.map((email, index) => {
            const { key, ...itemProps } = getItemProps({ index });
            const name = byEmail.get(email)?.name;
            const valid = isEmailAddress(email);
            return (
              <Chip
                key={key}
                {...itemProps}
                size='small'
                label={name || email}
                title={email}
                color={valid ? 'default' : 'error'}
                deleteIcon={<CloseRounded aria-label={`Remove ${name || email}`} />}
                sx={[softRaisedSmall, { maxWidth: '100%' }]}
              />
            );
          })
        }
        renderInput={(params) => (
          <TextField
            {...params}
            sx={softInputSx}
            label='To'
            required={!recipients.length}
            error={over}
            placeholder={recipients.length ? 'Add someone' : 'Pick people, or type addresses'}
            helperText={helper}
            slotProps={{
              ...params.slotProps,
              htmlInput: {
                ...params.inputProps,
                maxLength: 254,
                autoCapitalize: 'none',
                spellCheck: false,
                autoComplete: 'off',
                inputMode: 'email',
              },
            }}
          />
        )}
      />

      <Box role='group' aria-label='Add a group' sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {groups.map((group) => {
          const all = allIn(group.members);
          return (
            <Chip
              key={group.key}
              component='button'
              type='button'
              clickable
              aria-pressed={all}
              disabled={disabled || !group.members.length}
              onClick={() => toggleGroup(group)}
              label={`${group.label} (${group.members.length})`}
              sx={[softToggleSx, { minHeight: '2.75rem', borderRadius: 999, px: 0.5 }]}
            />
          );
        })}
        {recipients.length ? (
          <Button
            type='button'
            onClick={() => setRecipients([])}
            disabled={disabled}
            sx={[softRaisedSmall, softPressSx, { minHeight: '2.75rem', px: 2, borderRadius: 999 }]}
          >
            Clear
          </Button>
        ) : null}
      </Box>
      <Autocomplete
        options={buildings}
        value={null}
        blurOnSelect
        clearOnBlur
        disabled={disabled || !buildings.length}
        onChange={(_event, building) => {
          if (building) toggleGroup(building);
        }}
        getOptionLabel={(building) => building.label}
        isOptionEqualToValue={(option, value) => option.key === value.key}
        noOptionsText='No building with that code or name.'
        renderOption={({ key, ...props }, building) => {
          const all = allIn(building.members);
          const count = `${building.members.length} ${building.members.length === 1 ? 'person' : 'people'}`;
          const status = building.home ? 'On SLICs' : building.listed ? 'Not on SLICs yet' : 'Typed in, not on All Hubs';
          return (
            <Box component='li' key={key} {...props} aria-selected={all} sx={{ minHeight: '3rem', gap: 1.5 }}>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{building.label}</Typography>
                <Typography variant='body2' color='text.secondary'>
                  {all ? `${count} · added, pick again to take out` : `${count} · ${status}`}
                </Typography>
              </Box>
              {all ? <CheckRounded color='primary' aria-hidden /> : null}
            </Box>
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            sx={softInputSx}
            label='Add a home building'
            placeholder={buildings.length ? 'BETPA, 1809, Allentown…' : 'Nobody has named a building yet'}
            helperText='Everyone who says they start from that building. Pick it again to take them out.'
          />
        )}
      />
    </Box>
  );
}
