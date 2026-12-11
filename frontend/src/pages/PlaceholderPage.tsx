import React from 'react';
import { Card, CardContent, Typography } from '@mui/material';
import { PageHeader } from '../components/common/PageComponents';

export const PlaceholderPage: React.FC<{ title: string; description?: string }> = ({
  title,
  description,
}) => (
  <>
    <PageHeader title={title} subtitle={description} />
    <Card>
      <CardContent>
        <Typography variant="body1" color="text.secondary">
          {description || `${title} module is ready for integration.`}
        </Typography>
      </CardContent>
    </Card>
  </>
);
