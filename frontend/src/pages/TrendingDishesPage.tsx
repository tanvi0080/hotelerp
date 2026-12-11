import React, { useEffect, useState } from 'react';
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Grid2 as Grid,
  Stack,
  Typography,
} from '@mui/material';
import { Restaurant } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { PageHeader } from '../components/common/PageComponents';
import { formatINR } from '../utils/format';

export const TrendingDishesPage: React.FC = () => {
  const [days, setDays] = useState(30);
  const [dishes, setDishes] = useState<any[]>([]);

  useEffect(() => {
    apiClient
      .get('/reports/trending-dishes', { params: { days } })
      .then(({ data }) => setDishes(data.dishes || []))
      .catch(() => {});
  }, [days]);

  return (
    <Box>
      <PageHeader title="Trending Dishes" subtitle="Most frequently sold dishes by quantity & revenue" />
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

      <Grid container spacing={1.5}>
        {dishes.map((d, idx) => (
          <Grid key={d.foodName} size={{ xs: 12, sm: 6, md: 4 }}>
            <Card>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar
                    src={d.imageUrl || undefined}
                    variant="rounded"
                    sx={{ width: 52, height: 52, bgcolor: '#DBEAFE', color: 'primary.dark' }}
                  >
                    <Restaurant />
                  </Avatar>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" fontWeight={800}>
                      #{idx + 1} {d.foodName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {d.categoryName} • {d.quantitySold} sold
                    </Typography>
                    <Typography variant="body1" fontWeight={800} color="primary.dark">
                      {formatINR(d.totalSales)}
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
        {dishes.length === 0 && (
          <Grid size={12}>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <Typography color="text.secondary">No dish sales recorded for this period.</Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};
