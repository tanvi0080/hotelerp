import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Add, Close, Search } from '@mui/icons-material';
import { apiClient } from '../../api/client';
import { FoodCategory, FoodItem, InvoiceLineItem } from '../../types';
import { formatINR } from '../../utils/format';

interface FoodPickerDialogProps {
  open: boolean;
  onClose: () => void;
  onSelectItem: (item: InvoiceLineItem) => void;
}

export const FoodPickerDialog: React.FC<FoodPickerDialogProps> = ({
  open,
  onClose,
  onSelectItem,
}) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'ALL'>('ALL');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  // Quick custom item state (e.g., Soft Drink or Additional Item)
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Additional Items');
  const [customPrice, setCustomPrice] = useState('');
  const [customUnit, setCustomUnit] = useState('Piece');

  useEffect(() => {
    if (!open) return;
    apiClient
      .get<{ categories: (FoodCategory & { foodItems: FoodItem[] })[] }>('/menu/tree')
      .then(({ data }) => {
        setCategories(data.categories);
        const allItems: FoodItem[] = [];
        for (const c of data.categories) {
          for (const fi of c.foodItems) {
            allItems.push({
              ...fi,
              category: { id: c.id, name: c.name, hasSubcategories: c.hasSubcategories },
              subcategory: c.subcategories.find((s) => s.id === fi.subcategoryId) ?? null,
            });
          }
        }
        setItems(allItems);
      })
      .catch(() => {});
  }, [open]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategoryId !== 'ALL' && item.categoryId !== selectedCategoryId) return false;
      if (selectedSubcategoryId !== 'ALL' && item.subcategoryId !== selectedSubcategoryId)
        return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.gujaratiName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, selectedCategoryId, selectedSubcategoryId, search]);

  const handlePick = (item: FoodItem) => {
    const price = Number(item.price);
    onSelectItem({
      foodItemId: item.id,
      categoryId: item.categoryId,
      subcategoryId: item.subcategoryId ?? null,
      categoryName: item.category?.name ?? 'General',
      subcategoryName: item.subcategory?.name ?? null,
      foodName: item.name,
      unit: item.plateType || 'Plate',
      quantity: 1,
      price,
      totalAmount: price,
    });
  };

  const handleAddCustom = () => {
    const price = Number(customPrice || 0);
    if (!customName.trim() || price < 0) return;
    onSelectItem({
      foodItemId: null,
      categoryName: customCategory.trim() || 'Additional Items',
      subcategoryName: null,
      foodName: customName.trim(),
      unit: customUnit.trim() || 'Piece',
      quantity: 1,
      price,
      totalAmount: price,
    });
    setCustomName('');
    setCustomPrice('');
    setCustomOpen(false);
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Typography variant="h6" fontWeight={700}>
          Select Food Item
        </Typography>
        <IconButton onClick={onClose} aria-label="Close">
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 1.5 }}>
        <Stack spacing={1.5}>
          <TextField
            placeholder="Search dish name or Gujarati name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
          />

          {/* Category Chips */}
          <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 0.5 }}>
            <Chip
              label="All"
              color={selectedCategoryId === 'ALL' ? 'primary' : 'default'}
              onClick={() => {
                setSelectedCategoryId('ALL');
                setSelectedSubcategoryId('ALL');
              }}
            />
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                color={selectedCategoryId === cat.id ? 'primary' : 'default'}
                onClick={() => {
                  setSelectedCategoryId(cat.id);
                  setSelectedSubcategoryId('ALL');
                }}
              />
            ))}
          </Box>

          {/* Subcategory Chips */}
          {(() => {
            const visibleSubcategories =
              selectedCategoryId === 'ALL'
                ? categories.flatMap((c) => c.subcategories)
                : activeCategory && activeCategory.hasSubcategories
                ? activeCategory.subcategories
                : [];
            if (visibleSubcategories.length === 0) return null;
            return (
              <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 0.5 }}>
                <Chip
                  size="small"
                  label="All Subcategories"
                  variant={selectedSubcategoryId === 'ALL' ? 'filled' : 'outlined'}
                  color="secondary"
                  onClick={() => setSelectedSubcategoryId('ALL')}
                />
                {visibleSubcategories.map((sub) => (
                  <Chip
                    key={sub.id}
                    size="small"
                    label={sub.name}
                    variant={selectedSubcategoryId === sub.id ? 'filled' : 'outlined'}
                    color="secondary"
                    onClick={() => setSelectedSubcategoryId(sub.id)}
                  />
                ))}
              </Box>
            );
          })()}

          {/* Custom / Extra Item Toggle */}
          <Box>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCustomOpen((p) => !p)}
              fullWidth
            >
              {customOpen ? 'Hide Custom / Extra Item' : '+ Add Custom Item (Soft Drink / Extra)'}
            </Button>
            {customOpen && (
              <Stack spacing={1.2} sx={{ mt: 1.2, p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                <TextField
                  label="Item Name"
                  placeholder="e.g. Soft Drink"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="Category"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                  />
                  <TextField
                    label="Unit"
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                  />
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="Price (₹)"
                    type="number"
                    inputProps={{ inputMode: 'decimal' }}
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                  />
                  <Button variant="contained" onClick={handleAddCustom} sx={{ minWidth: 110 }}>
                    Add
                  </Button>
                </Stack>
              </Stack>
            )}
          </Box>

          {/* Items List */}
          <List disablePadding>
            {filteredItems.map((item) => (
              <ListItem
                key={item.id}
                divider
                sx={{ px: 1, py: 1.2 }}
                secondaryAction={
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<Add />}
                    onClick={() => handlePick(item)}
                  >
                    Add
                  </Button>
                }
              >
                <ListItemText
                  primary={
                    <Typography fontWeight={700} variant="body1">
                      {item.name}
                    </Typography>
                  }
                  secondary={
                    <Box>
                      {item.gujaratiName && (
                        <Typography variant="caption" display="block" color="text.secondary">
                          {item.gujaratiName}
                        </Typography>
                      )}
                      <Typography variant="body2" color="primary.dark" fontWeight={700}>
                        {formatINR(item.price)} / {item.plateType}
                        {item.subcategory ? ` • ${item.subcategory.name}` : ` • ${item.category?.name}`}
                      </Typography>
                    </Box>
                  }
                  sx={{ pr: 10 }}
                />
              </ListItem>
            ))}
            {filteredItems.length === 0 && (
              <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>
                No matching menu items found.
              </Typography>
            )}
          </List>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 1.5 }}>
        <Button onClick={onClose} fullWidth variant="outlined">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
};
