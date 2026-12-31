// Accounts that may be one person: the "Possible duplicates" filter on
// /admin/users. Drivers sign up again with another email, so the name is what
// matches. It only suggests; an admin decides. No imports, so it can be
// checked on made-up names.
//
// Two names are the same when they have the same words in any order ("Jane
// Doe", "DOE, JANE", "janedoe"). They're similar when the last names match, or
// are a letter apart, and the first names could be one person's: an initial
// ("J Doe"), a short form ("Rob", "Mike"), or a letter apart ("Jon", "John").
// Middle names are ignored. A first name alone matches only itself. Two
// different suffixes (Sr, Jr) are two people; one with a suffix and one
// without is only similar, since a father and son often leave it off.

const SUFFIXES = new Map([
  ['jr', 'jr'], ['junior', 'jr'], ['sr', 'sr'], ['senior', 'sr'], ['ii', 'ii'], ['iii', 'iii'], ['iv', 'iv'],
]);

// Short forms that aren't the start of the full name (those match anyway).
const NICKNAMES = [
  ['michael', 'mike', 'mikey', 'mick'],
  ['robert', 'bob', 'bobby', 'rob', 'robbie'],
  ['william', 'bill', 'billy', 'will', 'willie', 'liam'],
  ['richard', 'rick', 'ricky', 'dick', 'rich', 'richie'],
  ['james', 'jim', 'jimmy', 'jamie'],
  ['john', 'jack', 'johnny'],
  ['joseph', 'joe', 'joey'],
  ['thomas', 'tom', 'tommy'],
  ['charles', 'charlie', 'chuck'],
  ['edward', 'ed', 'eddie', 'ted'],
  ['anthony', 'tony'],
  ['stephen', 'steven', 'steve'],
  ['lawrence', 'larry'],
  ['gerald', 'jerry', 'gerry'],
  ['henry', 'hank', 'harry'],
  ['jose', 'pepe'],
  ['francisco', 'frank', 'paco', 'pancho'],
  ['margaret', 'peggy', 'maggie', 'meg'],
  ['elizabeth', 'liz', 'beth', 'betty', 'lisa'],
  ['katherine', 'catherine', 'kathryn', 'kathy', 'cathy', 'kate', 'katie'],
  ['patricia', 'pat', 'patty', 'trish'],
  ['patrick', 'pat', 'paddy'],
  ['alexander', 'alex', 'sasha', 'xander'],
  ['andrew', 'andy', 'drew'],
  ['david', 'dave', 'davey'],
  ['kenneth', 'ken', 'kenny'],
  ['ronald', 'ron', 'ronnie'],
];

// 'DOE, JANE M.' → ['jane', 'm', 'doe']: lower case without accents, the part
// before a comma moved last, anything but letters dropped.
function wordsOf(name) {
  const text = String(name ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’.]/g, '');
  const [last, ...rest] = text.split(',');
  return (rest.length ? `${rest.join(' ')} ${last}` : last)
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

// One letter added, dropped, changed or swapped with its neighbor.
function oneLetterApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  const left = a.slice(start, endA);
  const right = b.slice(start, endB);
  if (left.length <= 1 && right.length <= 1) return true;
  return left.length === 2 && right.length === 2 && left[0] === right[1] && left[1] === right[0];
}

function firstNamesFit(a, b) {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.startsWith(short) && (short.length === 1 || short.length >= 3)) return true;
  if (NICKNAMES.some((names) => names.includes(a) && names.includes(b))) return true;
  // A changed letter in a short name is another name (Mark, Mary); a missing
  // one is a spelling (Jon, John).
  const shortest = a.length === b.length ? 6 : 3;
  return short.length >= shortest && oneLetterApart(a, b);
}

const profileOf = (name) => {
  const all = wordsOf(name);
  const words = all.filter((word) => !SUFFIXES.has(word));
  return {
    words,
    suffix: SUFFIXES.get(all.find((word) => SUFFIXES.has(word))) ?? '',
    sorted: [...words].sort().join(' '),
    joined: words.join(''),
    first: words[0] ?? '',
    last: words.at(-1) ?? '',
  };
};

function compare(a, b) {
  if (!a.words.length || !b.words.length) return null;
  if (a.suffix && b.suffix && a.suffix !== b.suffix) return null;
  if (a.sorted === b.sorted || a.joined === b.joined) return a.suffix === b.suffix ? 'same' : 'similar';
  if (a.words.length < 2 || b.words.length < 2) return null;
  if (a.last === b.last) return firstNamesFit(a.first, b.first) ? 'similar' : null;
  // A typo in the last name needs the whole first name to match.
  const typo = Math.min(a.last.length, b.last.length) >= 5 && oneLetterApart(a.last, b.last);
  return typo && a.first === b.first && a.first.length > 1 ? 'similar' : null;
}

// How two names match: 'same', 'similar' or null.
export const compareNames = (a, b) => compare(profileOf(a), profileOf(b));

// `users` ({ _id, name }) → `[{ key, match: 'same' | 'similar', users, pairs }]`:
// every set of two or more that may be one person, same names first, then by
// name. A set is 'same' only when all its names are. `pairs` are the
// `[user, user]` in it that match each other. `skip(user, user)` leaves out a
// pair someone said isn't one person.
export function duplicateGroups(users, skip = () => false) {
  const people = users.map((user) => ({ user, profile: profileOf(user.name) }));
  const parent = people.map((_, index) => index);
  const root = (index) => {
    let at = index;
    while (parent[at] !== at) at = parent[at];
    return at;
  };
  const similar = [];
  const matched = [];
  for (let i = 0; i < people.length; i += 1) {
    for (let j = i + 1; j < people.length; j += 1) {
      const match = compare(people[i].profile, people[j].profile);
      if (!match || skip(people[i].user, people[j].user)) continue;
      matched.push([i, j]);
      if (match === 'similar') similar.push(i);
      parent[root(j)] = root(i);
    }
  }
  const similarRoots = new Set(similar.map(root));
  const groups = new Map();
  people.forEach(({ user }, index) => {
    const at = root(index);
    groups.set(at, [...(groups.get(at) ?? []), user]);
  });
  return [...groups]
    .filter(([, members]) => members.length > 1)
    .map(([at, members]) => ({
      key: String(members[0]._id),
      match: similarRoots.has(at) ? 'similar' : 'same',
      users: members,
      pairs: matched.filter(([i]) => root(i) === at).map((pair) => pair.map((index) => people[index].user)),
    }))
    .sort(
      (a, b) =>
        (a.match === 'same' ? 0 : 1) - (b.match === 'same' ? 0 : 1) ||
        String(a.users[0].name).localeCompare(String(b.users[0].name)),
    );
}
