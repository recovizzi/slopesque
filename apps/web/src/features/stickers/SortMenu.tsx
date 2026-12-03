// The sort button of a tab of the Stickers et emoji app (openspec add-stickers-app, design decision 8): its icon and
// the current order's short name; a menu of the tab's orders, the current one ticked.
import { useState } from 'react';
import { Button, Menu, MenuItem, Popover } from '../../design';
import { ORDER_LABEL, ORDER_SHORT, ORDERS, type Order } from './model';
import type { LibraryTab } from './open';

export function SortMenu({ tab, order, onOrder }: { tab: LibraryTab; order: Order; onOrder: (o: Order) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className="lib-sort"
      trigger={
        <Button
          variant="ghost"
          size="sm"
          icon="sort"
          aria-haspopup="menu"
          aria-expanded={open}
          title={`Trier : ${ORDER_LABEL[order].toLowerCase()}`}
          onClick={() => setOpen(!open)}
        >
          {ORDER_SHORT[order]}
        </Button>
      }
    >
      <Menu side="bottom" label="Trier">
        {ORDERS[tab].map(o => (
          <MenuItem
            key={o}
            checked={o === order}
            onClick={() => {
              onOrder(o);
              setOpen(false);
            }}
          >
            {ORDER_LABEL[o]}
          </MenuItem>
        ))}
      </Menu>
    </Popover>
  );
}
