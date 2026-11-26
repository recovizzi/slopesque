// Helpers shared by the steps of the end-to-end run: a generated picture, a message sent, a file chosen in the chat menu.
export const png = async (frame, w, h, color) =>
  Buffer.from(
    await frame.evaluate(
      ([w, h, color]) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const x = c.getContext('2d');
        x.fillStyle = color;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#fff';
        x.beginPath();
        x.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, 7);
        x.fill();
        return c.toDataURL('image/png').split(',')[1];
      },
      [w, h, color],
    ),
    'base64',
  );
export const say = async (frame, text) => {
  await frame.locator('[name="text"]').fill(text);
  await frame.locator('[name="text"]').press('Enter');
};
export const chooseFile = async (frame, name, buffer) => {
  await frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([
    frame.page().waitForEvent('filechooser'),
    frame.getByRole('menuitem', { name: 'Fichier' }).click(),
  ]);
  await chooser.setFiles({ name, mimeType: 'image/png', buffer });
  await frame.locator('.chat-panel.upload .upload-choice').waitFor();
};
