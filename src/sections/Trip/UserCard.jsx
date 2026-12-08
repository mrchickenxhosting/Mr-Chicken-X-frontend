
import PropTypes from 'prop-types';

import {
  Box,
  Card,
  Chip,
  Stack,
  Button,
  Divider,
  TextField,
  Typography,
} from '@mui/material';

const formatAmount = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function UserCard({
  row,
  rateDraft,
  onRateChange,
  onApprove,
  onReject,
  isVerifying = false,
}) {
  const status = row.verification_status || 'PENDING';
  const isPending = status === 'PENDING';

  const currentRate =
    rateDraft !== undefined && rateDraft !== ''
      ? Number(rateDraft)
      : Number(row.rate || 0);

  const previewAmount = Number(row.weight || 0) * currentRate;

let statusColor = 'warning';

if (status === 'APPROVED') {
  statusColor = 'success';
} else if (status === 'REJECTED') {
  statusColor = 'error';
}

  return (
    <Card sx={{ p: 2 }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
        spacing={1}
      >
        <Box>
          <Typography variant="subtitle1" fontWeight={600}>
            {row.customer_name || 'Driver Transfer'}
          </Typography>

          {row.customer_id == null && (
            <Typography variant="caption" color="text.secondary">
              Driver-to-driver sale
            </Typography>
          )}
        </Box>

        <Chip
          size="small"
          color={statusColor}
          label={status}
          variant={isPending ? 'outlined' : 'filled'}
        />
      </Stack>

      <Divider sx={{ my: 1.5 }} />

      <Stack spacing={1}>
        <Typography variant="body2">
          Cage No: <strong>{row.cage_number || '-'}</strong>
        </Typography>

        <Typography variant="body2">
          Bird Count: <strong>{row.bird_count || 0}</strong>
        </Typography>

        <Typography variant="body2">
          Weight: <strong>{Number(row.weight || 0).toFixed(2)} kg</strong>
        </Typography>

        {isPending ? (
          <>
            <TextField
              label="Edit Rate per KG"
              type="number"
              size="small"
              fullWidth
              value={rateDraft ?? row.rate ?? ''}
              onChange={(event) => onRateChange(row.id, event.target.value)}
              inputProps={{ min: 0, step: '0.01' }}
            />

            <Typography variant="caption" color="text.secondary">
              Original rate: ₹{formatAmount(row.original_rate)}
            </Typography>

            <Box>
              <Typography variant="body2" color="text.secondary">
                Recalculated Amount
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                ₹{formatAmount(previewAmount)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Original amount: ₹{formatAmount(row.original_total_amount)}
              </Typography>
            </Box>
          </>
        ) : (
          <>
            <Typography variant="body2">
              Rate: <strong>₹{formatAmount(row.rate)}</strong>
            </Typography>

            <Typography variant="body2">
              Total: <strong>₹{formatAmount(row.total_amount)}</strong>
            </Typography>

            <Typography variant="caption" color="text.secondary">
              Original rate: ₹{formatAmount(row.original_rate)} • Original
              amount: ₹{formatAmount(row.original_total_amount)}
            </Typography>
          </>
        )}

        <Divider sx={{ my: 0.5 }} />

        <Typography variant="body2">
          Payment Mode: <strong>{row.payment_mode || '-'}</strong>
        </Typography>

        <Typography variant="body2">
          Cash: <strong>₹{formatAmount(row.cash_amount)}</strong>
        </Typography>

        <Typography variant="body2">
          UPI: <strong>₹{formatAmount(row.upi_amount)}</strong>
        </Typography>

        <Typography variant="caption" color="text.secondary">
          Time:{' '}
          {row.created_at
            ? new Date(row.created_at).toLocaleTimeString('en-IN')
            : '-'}
        </Typography>

        {row.verified_at && (
          <Typography variant="caption" color="text.secondary">
            Verified: {new Date(row.verified_at).toLocaleString('en-IN')}
            {row.verified_by_name ? ` • ${row.verified_by_name}` : ''}
          </Typography>
        )}

        {isPending && (
          <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
            <Button
              fullWidth
              variant="contained"
              color="success"
              disabled={isVerifying || !Number.isFinite(currentRate) || currentRate < 0}
              onClick={() => onApprove(row)}
            >
              Approve
            </Button>

            <Button
              fullWidth
              variant="outlined"
              color="error"
              disabled={isVerifying}
              onClick={() => onReject(row)}
            >
              Reject
            </Button>
          </Stack>
        )}
      </Stack>
    </Card>
  );
}

UserCard.propTypes = {
  row: PropTypes.object.isRequired,
  rateDraft: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onRateChange: PropTypes.func.isRequired,
  onApprove: PropTypes.func.isRequired,
  onReject: PropTypes.func.isRequired,
  isVerifying: PropTypes.bool,
};
