import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid2 as Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add,
  Category as CategoryIcon,
  Delete,
  Edit,
  Restaurant,
  Search,
} from '@mui/icons-material';
import { apiClient } from '../api/client';
import { FoodCategory, FoodItem, FoodSubcategory } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { formatINR } from '../utils/format';

export const FoodMenuPage: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'ALL'>('ALL');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Food Item Dialog
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [itemForm, setItemForm] = useState({
    categoryId: '',
    subcategoryId: '',
    name: '',
    gujaratiName: '',
    description: '',
    price: '',
    plateType: 'Full Plate',
    isAvailable: true,
  });
  const [itemImageFile, setItemImageFile] = useState<File | null>(null);

  // Category Dialog
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<FoodCategory | null>(null);
  const [catForm, setCatForm] = useState({
    name: '',
    description: '',
    hasSubcategories: true,
    isActive: true,
    sortOrder: '0',
  });

  // Subcategory Dialog
  const [subDialogOpen, setSubDialogOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<FoodSubcategory | null>(null);
  const [subForm, setSubForm] = useState({
    categoryId: '',
    name: '',
    isActive: true,
    sortOrder: '0',
  });

  const loadData = useCallback(async () => {
    try {
      const [catRes, itemRes] = await Promise.all([
        apiClient.get<{ categories: FoodCategory[] }>('/menu/categories'),
        apiClient.get<{ items: FoodItem[] }>('/menu/items'),
      ]);
      setCategories(catRes.data.categories);
      setItems(itemRes.data.items);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load menu data');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId]
  );

  const formSelectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === itemForm.categoryId),
    [categories, itemForm.categoryId]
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

  const openNewItem = () => {
    setEditingItem(null);
    const defaultCat = categories[0];
    setItemForm({
      categoryId: defaultCat ? String(defaultCat.id) : '',
      subcategoryId: '',
      name: '',
      gujaratiName: '',
      description: '',
      price: '',
      plateType: 'Full Plate',
      isAvailable: true,
    });
    setItemImageFile(null);
    setItemDialogOpen(true);
  };

  const openEditItem = (item: FoodItem) => {
    setEditingItem(item);
    setItemForm({
      categoryId: String(item.categoryId),
      subcategoryId: item.subcategoryId ? String(item.subcategoryId) : '',
      name: item.name,
      gujaratiName: item.gujaratiName || '',
      description: item.description || '',
      price: String(item.price),
      plateType: item.plateType,
      isAvailable: item.isAvailable,
    });
    setItemImageFile(null);
    setItemDialogOpen(true);
  };

  const handleSaveItem = async () => {
    setError(null);
    try {
      const fd = new FormData();
      fd.append('categoryId', itemForm.categoryId);
      if (formSelectedCategory?.hasSubcategories && itemForm.subcategoryId) {
        fd.append('subcategoryId', itemForm.subcategoryId);
      } else {
        fd.append('subcategoryId', '');
      }
      fd.append('name', itemForm.name);
      fd.append('gujaratiName', itemForm.gujaratiName);
      fd.append('description', itemForm.description);
      fd.append('price', itemForm.price);
      fd.append('plateType', itemForm.plateType);
      fd.append('isAvailable', String(itemForm.isAvailable));
      if (itemImageFile) fd.append('image', itemImageFile);

      if (editingItem) {
        await apiClient.put(`/menu/items/${editingItem.id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await apiClient.post('/menu/items', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      setItemDialogOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save food item');
    }
  };

  const handleToggleItemAvailability = async (id: number) => {
    await apiClient.patch(`/menu/items/${id}/availability`);
    await loadData();
  };

  const handleDeleteItem = async (id: number) => {
    if (!window.confirm('Delete this food item?')) return;
    try {
      await apiClient.delete(`/menu/items/${id}`);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Cannot delete food item');
    }
  };

  const handleSaveCategory = async () => {
    setError(null);
    try {
      const payload = {
        name: catForm.name,
        description: catForm.description || null,
        hasSubcategories: catForm.hasSubcategories,
        isActive: catForm.isActive,
        sortOrder: Number(catForm.sortOrder || 0),
      };
      if (editingCat) {
        await apiClient.put(`/menu/categories/${editingCat.id}`, payload);
      } else {
        await apiClient.post('/menu/categories', payload);
      }
      setCatDialogOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save category');
    }
  };

  const handleSaveSubcategory = async () => {
    setError(null);
    try {
      const payload = {
        categoryId: Number(subForm.categoryId),
        name: subForm.name,
        isActive: subForm.isActive,
        sortOrder: Number(subForm.sortOrder || 0),
      };
      if (editingSub) {
        await apiClient.put(`/menu/subcategories/${editingSub.id}`, payload);
      } else {
        await apiClient.post('/menu/subcategories', payload);
      }
      setSubDialogOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save subcategory');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Food Menu"
        subtitle="Dynamic categories, subcategories & dish pricing"
        extra={
          <Button
            variant="outlined"
            startIcon={<Add />}
            onClick={() => {
              const defaultCat =
                (selectedCategoryId !== 'ALL'
                  ? categories.find((c) => c.id === selectedCategoryId)
                  : undefined) ??
                categories.find((c) => c.hasSubcategories) ??
                categories[0];
              setEditingSub(null);
              setSubForm({
                categoryId: defaultCat ? String(defaultCat.id) : '',
                name: '',
                isActive: true,
                sortOrder: String((defaultCat?.subcategories?.length ?? 0) + 1),
              });
              setSubDialogOpen(true);
            }}
            sx={{ whiteSpace: 'nowrap', flexShrink: 0, width: { xs: '100%', sm: 'auto' } }}
          >
            Add Subcategory
          </Button>
        }
        actionLabel={tab === 0 ? 'Add Dish' : 'Add Category'}
        onAction={() => {
          if (tab === 0) {
            openNewItem();
          } else {
            setEditingCat(null);
            setCatForm({
              name: '',
              description: '',
              hasSubcategories: true,
              isActive: true,
              sortOrder: '0',
            });
            setCatDialogOpen(true);
          }
        }}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label={`Food Items (${items.length})`} />
        <Tab label={`Categories & Subcategories (${categories.length})`} />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={1.5}>
          <TextField
            placeholder="Search dish or Gujarati name..."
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

          <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 0.5 }}>
            <Chip
              label="All Categories"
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
                variant={cat.isActive ? 'filled' : 'outlined'}
                onClick={() => {
                  setSelectedCategoryId(cat.id);
                  setSelectedSubcategoryId('ALL');
                }}
              />
            ))}
          </Box>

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
                  color="secondary"
                  variant={selectedSubcategoryId === 'ALL' ? 'filled' : 'outlined'}
                  onClick={() => setSelectedSubcategoryId('ALL')}
                />
                {visibleSubcategories.map((sub) => (
                  <Chip
                    key={sub.id}
                    size="small"
                    label={sub.name}
                    color="secondary"
                    variant={selectedSubcategoryId === sub.id ? 'filled' : 'outlined'}
                    onClick={() => setSelectedSubcategoryId(sub.id)}
                  />
                ))}
              </Box>
            );
          })()}

          <Grid container spacing={1.5}>
            {filteredItems.map((item) => (
              <Grid key={item.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                <Card>
                  <CardContent sx={{ p: 1.75 }}>
                    <Stack direction="row" spacing={1.5} alignItems="flex-start">
                      <Avatar
                        src={item.imageUrl || undefined}
                        variant="rounded"
                        sx={{ width: 56, height: 56, bgcolor: '#DBEAFE', color: 'primary.dark' }}
                      >
                        <Restaurant />
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                          <Typography variant="subtitle1" fontWeight={700} noWrap>
                            {item.name}
                          </Typography>
                          <Typography variant="subtitle1" fontWeight={800} color="primary.dark">
                            {formatINR(item.price)}
                          </Typography>
                        </Box>
                        {item.gujaratiName && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {item.gujaratiName}
                          </Typography>
                        )}
                        <Typography variant="caption" color="text.secondary" display="block">
                          {item.category?.name}
                          {item.subcategory ? ` • ${item.subcategory.name}` : ''} • {item.plateType}
                        </Typography>

                        <Box
                          sx={{
                            mt: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <FormControlLabel
                            control={
                              <Switch
                                size="small"
                                checked={item.isAvailable}
                                onChange={() => handleToggleItemAvailability(item.id)}
                              />
                            }
                            label={
                              <Typography variant="caption" fontWeight={600}>
                                {item.isAvailable ? 'Available' : 'Unavailable'}
                              </Typography>
                            }
                          />
                          <Box>
                            <IconButton size="small" onClick={() => openEditItem(item)}>
                              <Edit fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteItem(item.id)}
                            >
                              <Delete fontSize="small" />
                            </IconButton>
                          </Box>
                        </Box>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={1.5}>
          {categories.map((cat) => (
            <Card key={cat.id}>
              <CardContent>
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CategoryIcon color="primary" />
                    <Box>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {cat.name}{' '}
                        <Chip
                          size="small"
                          label={cat.isActive ? 'Active' : 'Inactive'}
                          color={cat.isActive ? 'success' : 'default'}
                        />
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {cat.hasSubcategories ? 'Uses subcategories' : 'Direct items (no subcategories)'} •{' '}
                        {cat._count?.foodItems ?? 0} dishes
                      </Typography>
                    </Box>
                  </Box>

                  <Stack direction="row" spacing={1}>
                    {cat.hasSubcategories && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Add />}
                        onClick={() => {
                          setEditingSub(null);
                          setSubForm({
                            categoryId: String(cat.id),
                            name: '',
                            isActive: true,
                            sortOrder: String(cat.subcategories.length + 1),
                          });
                          setSubDialogOpen(true);
                        }}
                      >
                        Subcategory
                      </Button>
                    )}
                    <IconButton
                      size="small"
                      onClick={() => {
                        setEditingCat(cat);
                        setCatForm({
                          name: cat.name,
                          description: cat.description || '',
                          hasSubcategories: cat.hasSubcategories,
                          isActive: cat.isActive,
                          sortOrder: String(cat.sortOrder),
                        });
                        setCatDialogOpen(true);
                      }}
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={async () => {
                        if (!window.confirm(`Delete category ${cat.name}?`)) return;
                        try {
                          await apiClient.delete(`/menu/categories/${cat.id}`);
                          await loadData();
                        } catch (err: any) {
                          setError(err?.response?.data?.message || 'Cannot delete category');
                        }
                      }}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Stack>
                </Box>

                {cat.hasSubcategories && cat.subcategories.length > 0 && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
                    {cat.subcategories.map((sub) => (
                      <Chip
                        key={sub.id}
                        label={sub.name}
                        variant="outlined"
                        onClick={() => {
                          setEditingSub(sub);
                          setSubForm({
                            categoryId: String(sub.categoryId),
                            name: sub.name,
                            isActive: sub.isActive,
                            sortOrder: String(sub.sortOrder),
                          });
                          setSubDialogOpen(true);
                        }}
                        onDelete={async () => {
                          if (!window.confirm(`Delete subcategory ${sub.name}?`)) return;
                          try {
                            await apiClient.delete(`/menu/subcategories/${sub.id}`);
                            await loadData();
                          } catch (err: any) {
                            setError(err?.response?.data?.message || 'Cannot delete subcategory');
                          }
                        }}
                      />
                    ))}
                  </Box>
                )}
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {/* Food Item Dialog */}
      <Dialog open={itemDialogOpen} onClose={() => setItemDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight={700}>
          {editingItem ? 'Edit Food Item' : 'Add Food Item'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Food Category"
              value={itemForm.categoryId}
              onChange={(e) =>
                setItemForm((f) => ({ ...f, categoryId: e.target.value, subcategoryId: '' }))
              }
            >
              {categories.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>

            {formSelectedCategory?.hasSubcategories && (
              <TextField
                select
                label="Food Subcategory"
                value={itemForm.subcategoryId}
                onChange={(e) => setItemForm((f) => ({ ...f, subcategoryId: e.target.value }))}
              >
                <MenuItem value="">None</MenuItem>
                {formSelectedCategory.subcategories.map((s) => (
                  <MenuItem key={s.id} value={String(s.id)}>
                    {s.name}
                  </MenuItem>
                ))}
              </TextField>
            )}

            <TextField
              label="Food Name"
              value={itemForm.name}
              onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="Gujarati Name (Optional)"
              value={itemForm.gujaratiName}
              onChange={(e) => setItemForm((f) => ({ ...f, gujaratiName: e.target.value }))}
            />
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="Price (₹)"
                type="number"
                inputProps={{ inputMode: 'decimal' }}
                value={itemForm.price}
                onChange={(e) => setItemForm((f) => ({ ...f, price: e.target.value }))}
              />
              <TextField
                label="Plate Type"
                value={itemForm.plateType}
                onChange={(e) => setItemForm((f) => ({ ...f, plateType: e.target.value }))}
                placeholder="Full Plate / Piece / Bowl"
              />
            </Stack>
            <TextField
              label="Description"
              multiline
              rows={2}
              value={itemForm.description}
              onChange={(e) => setItemForm((f) => ({ ...f, description: e.target.value }))}
            />
            <Button variant="outlined" component="label">
              {itemImageFile ? `Selected: ${itemImageFile.name}` : 'Upload Food Image (Optional)'}
              <input
                type="file"
                hidden
                accept="image/*"
                onChange={(e) => setItemImageFile(e.target.files?.[0] ?? null)}
              />
            </Button>
            <FormControlLabel
              control={
                <Switch
                  checked={itemForm.isAvailable}
                  onChange={(e) => setItemForm((f) => ({ ...f, isAvailable: e.target.checked }))}
                />
              }
              label="Available on Menu"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setItemDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveItem}>
            Save Food Item
          </Button>
        </DialogActions>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={catDialogOpen} onClose={() => setCatDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={700}>
          {editingCat ? 'Edit Category' : 'Add Category'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Category Name"
              value={catForm.name}
              onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="Description"
              value={catForm.description}
              onChange={(e) => setCatForm((f) => ({ ...f, description: e.target.value }))}
            />
            <TextField
              label="Sort Order"
              type="number"
              inputProps={{ inputMode: 'numeric' }}
              value={catForm.sortOrder}
              onChange={(e) => setCatForm((f) => ({ ...f, sortOrder: e.target.value }))}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={catForm.hasSubcategories}
                  onChange={(e) =>
                    setCatForm((f) => ({ ...f, hasSubcategories: e.target.checked }))
                  }
                />
              }
              label="Has Subcategories"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={catForm.isActive}
                  onChange={(e) => setCatForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
              }
              label="Active"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCatDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveCategory}>
            Save Category
          </Button>
        </DialogActions>
      </Dialog>

      {/* Subcategory Dialog */}
      <Dialog open={subDialogOpen} onClose={() => setSubDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={700}>
          {editingSub ? 'Edit Subcategory' : 'Add Subcategory'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Parent Category"
              value={subForm.categoryId}
              onChange={(e) => setSubForm((f) => ({ ...f, categoryId: e.target.value }))}
            >
              {categories.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Subcategory Name"
              value={subForm.name}
              onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="Sort Order"
              type="number"
              inputProps={{ inputMode: 'numeric' }}
              value={subForm.sortOrder}
              onChange={(e) => setSubForm((f) => ({ ...f, sortOrder: e.target.value }))}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={subForm.isActive}
                  onChange={(e) => setSubForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
              }
              label="Active"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setSubDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveSubcategory}>
            Save Subcategory
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
