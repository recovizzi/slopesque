// Opening an application from the room: shared by the suites of the apps (Dessin, Paquets de cartes, Propositions).

/** The app `label` opened from the launcher, or brought back from the rail when it is already open. */
export async function launch(frame, label) {
  const rail = frame.locator('.app-rail');
  const onRail = rail.getByRole('button', { name: new RegExp(`^${label}`) });
  if (await onRail.count()) await onRail.click();
  else {
    await rail.getByRole('button', { name: 'Applications', exact: true }).click();
    await frame.locator('.launcher').getByRole('button', { name: label, exact: true }).click();
  }
}

/** Back to the room (the app stays open). */
export const toRoom = frame =>
  frame
    .locator('.app-rail')
    .getByRole('button', { name: /^Salon/ })
    .click();
