import React, { useEffect, useState } from 'react';
import { Box, Card, CardContent, Chip, Grid2 as Grid, Stack, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiClient } from '../api/client';
import { PageHeader } from '../components/common/PageComponents';
import { formatINR } from '../utils/format';

export const TrendingCategoriesPage: React.FC = () => {
  const [days, setDays] = useState(30);
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    apiClient
      .get('/reports/trending-categories', { params: { days } })
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => {});
  }, [days]);

  return (
    <Box>
      <PageHeader
        title="Trending Food Categories"
        subtitle="Category-wise sales amount & plate volume"
      />
      <Stack direction="row" spacing={1} mb={2}>
        {[7, 30, 90, 365].map((d) => (
          <Chip
            key={d}
            label={`Last ${d} Days`}
            color={days === d ? 'primary' : 'default'}
            onClick={() => setDays(d)}
          />
        ))}
      </Stack>

      {categories.length > 0 && (
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Box sx={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={categories}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="categoryName" />
                  <YAxis />
                  <Tooltip formatter={(v: any) => formatINR(v)} />
                  <Bar dataKey="totalSales" name="Total Sales" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={1.5}>
        {categories.map((c) => (
          <Grid key={c.categoryName} size={{ xs: 12, sm: 6, md: 4 }}>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={800}>
                  {c.categoryName}
                </Typography>
                <Typography variant="h5" fontWeight={800} color="secondary.dark" my={0.5}>
                  {formatINR(c.totalSales)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Quantity Sold: {c.quantitySold}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};
