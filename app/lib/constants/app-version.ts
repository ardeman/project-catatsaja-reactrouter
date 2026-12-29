// The format of what this app stores. Raise it with a change older apps
// would damage (they would write the old format). The deploy then raises
// `minAppVersion` in `config/app` to it (README → Deployment): apps still
// open on an older version are asked to reload.
export const appVersion = 21
