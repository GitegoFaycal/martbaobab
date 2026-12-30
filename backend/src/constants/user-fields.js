// What a signed-in person may see about their own account. Every endpoint that
// returns "me" uses this list, so the edit form always gets every saved field.
export const ownUserFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  district: true,
  sector: true,
  cell: true,
  village: true,
  lat: true,
  lng: true,
  headline: true,
  bio: true,
  skills: true,
  avatarUrl: true,
  active: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
};
