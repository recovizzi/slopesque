// The sort button of a tab of the Stickers et emoji app (openspec add-stickers-app, design decision 8): its icon and
// the current order's short name; a menu of the tab's orders, the current one ticked.
import { Button, MenuButton, MenuItem } from '../../design';
import { ORDER_LABEL, ORDER_SHORT, ORDERS, type Order } from './model';
import type { LibraryTab } from './open';

export function SortMenu({ tab, order, onOrder }: { tab: LibraryTab; order: Order; onOrder: (o: Order) => void }) {
  return (
    <MenuButton
      label="Trier"
      className="lib-sort"
      trigger={(open, toggle) => (
        <Button
          variant="ghost"
          size="sm"
          icon="sort"
          aria-haspopup="menu"
          aria-expanded={open}
          title={`Trier : ${ORDER_LABEL[order].toLowerCase()}`}
          onClick={toggle}
        >
          {ORDER_SHORT[order]}
        </Button>
      )}
    >
      {close =>
        ORDERS[tab].map(o => (
          <MenuItem
            key={o}
            checked={o === order}
            onClick={() => {
              onOrder(o);
              close();
            }}
          >
            {ORDER_LABEL[o]}
          </MenuItem>
        ))
      }
    </MenuButton>
  );
}
