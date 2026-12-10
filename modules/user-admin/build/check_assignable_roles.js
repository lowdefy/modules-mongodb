// Build-time check on the `assignable_roles` var, run as the transformer of the
// update-access endpoint: an id the app's `auth.roles` catalogue does not
// declare would be offered by nothing, so it is a config mistake, not a runtime
// state.
export default function checkAssignableRoles(input, vars) {
  const assignable = vars.assignable_roles;
  if (assignable === null || assignable === undefined) return input;
  if (!Array.isArray(assignable)) {
    throw new Error(
      'The user-admin module var assignable_roles must be a list of role ids from the app\'s auth.roles catalogue.',
    );
  }
  const declared = new Set((vars.catalog ?? []).map((role) => role.id));
  const unknown = assignable.filter((id) => !declared.has(id));
  if (unknown.length > 0) {
    throw new Error(
      `The user-admin module var assignable_roles lists ${unknown
        .map((id) => `"${id}"`)
        .join(', ')}, which the app's auth.roles catalogue does not declare. ` +
        'Add each role to auth.roles, or take it out of assignable_roles.',
    );
  }
  return input;
}
