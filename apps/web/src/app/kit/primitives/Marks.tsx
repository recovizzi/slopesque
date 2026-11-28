// ?kit: Crown (the host's; its size by --crown-size), Dot (a player's colour mark) and Stack (a column or a row of
// spaced children).
import { hueColor } from '@slopesque/engines';
import { Avatar, Crown, Dot, Stack } from '../../../design';

export const title = 'Crown, Dot, Stack';
export const order = 70;

export default function Marks() {
  return (
    <>
      <div className="kit-row">
        <Crown />
        <Crown size="sm" />
        <Crown glyph="emoji" label="La plus grosse banque" />
        <Crown label="Numéro 1" className="kit-crown-sm" />
        <Dot color={hueColor(12)} size="xs" />
        <Dot color={hueColor(140)} />
        <Dot color={hueColor(222)} size="md" />
      </div>
      <Stack dir="row" gap={5} align="center" wrap>
        <Avatar name="Léa" hue={222} size="xs" />
        <span>Row, gap 5, centred</span>
        <Crown />
      </Stack>
      <Stack gap={2}>
        <span>Column, gap 2</span>
        <span>Second line</span>
      </Stack>
    </>
  );
}
