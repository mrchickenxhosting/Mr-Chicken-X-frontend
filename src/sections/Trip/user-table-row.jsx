
import PropTypes from 'prop-types';

import {
  Chip,
  Stack,
  Button,
  TableRow,
  TableCell,
  TextField,
  Typography,
} from '@mui/material';

// ----------------------------------------------------------------------

export default function UserTableRow({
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
    rateDraft !== undefined && rateDraft !== null
      ? rateDraft
      : String(row.rate ?? '');

  const numericRate = Number(currentRate);
  const weight = Number(row.weight || 0);

  const previewAmount =
    currentRate !== '' && Number.isFinite(numericRate)
      ? weight * numericRate
      : 0;

  let statusColor = 'warning';

  if (status === 'APPROVED') {
    statusColor = 'success';
  } else if (status === 'REJECTED') {
    statusColor = 'error';
  }

  return (
    <TableRow hover>
      {/* CUSTOMER */}
      <TableCell>
        <Typography variant="subtitle2">
          {row.customer_name || '-'}
        </Typography>
      </TableCell>

      {/* CAGE */}
      <TableCell>{row.cage_number || '-'}</TableCell>

      {/* BIRDS */}
      <TableCell>{row.bird_count ?? 0}</TableCell>

      {/* WEIGHT */}
      <TableCell>
        {weight.toFixed(2)}
      </TableCell>

      {/* RATE PER KG */}
      <TableCell sx={{ minWidth: 150 }}>
        {isPending ? (
          <Stack spacing={0.5}>
            <TextField
              type="number"
              size="small"
              value={currentRate}
              onChange={(event) =>
                onRateChange(row.id, event.target.value)
              }
              disabled={isVerifying}
              inputProps={{
                min: 0,
                step: '0.01',
              }}
              InputProps={{
                startAdornment: (
                  <Typography sx={{ mr: 0.5 }}>
                    ₹
                  </Typography>
                ),
              }}
              sx={{ width: 125 }}
            />

            <Typography
              variant="caption"
              color="text.secondary"
            >
              Original: ₹
              {Number(row.original_rate ?? row.rate ?? 0).toFixed(2)}
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={0.5}>
            <Typography fontWeight={600}>
              ₹{Number(row.rate || 0).toFixed(2)}
            </Typography>

            <Typography
              variant="caption"
              color="text.secondary"
            >
              Original: ₹
              {Number(row.original_rate ?? row.rate ?? 0).toFixed(2)}
            </Typography>
          </Stack>
        )}
      </TableCell>

      {/* AMOUNT */}
      <TableCell sx={{ minWidth: 140 }}>
        <Stack spacing={0.5}>
          <Typography fontWeight={600}>
            ₹
            {Number(
              isPending ? previewAmount : row.total_amount || 0
            ).toFixed(2)}
          </Typography>

          {isPending && (
            <Typography
              variant="caption"
              color="primary.main"
            >
              Preview amount
            </Typography>
          )}

          <Typography
            variant="caption"
            color="text.secondary"
          >
            Original: ₹
            {Number(
              row.original_total_amount ?? row.total_amount ?? 0
            ).toFixed(2)}
          </Typography>
        </Stack>
      </TableCell>

      {/* PAYMENT MODE */}
      <TableCell>{row.payment_mode || '-'}</TableCell>

      {/* CASH */}
      <TableCell>
        ₹{Number(row.cash_amount || 0).toFixed(2)}
      </TableCell>

      {/* UPI */}
      <TableCell>
        ₹{Number(row.upi_amount || 0).toFixed(2)}
      </TableCell>

      {/* TIME */}
      <TableCell>
        {row.created_at
          ? new Date(row.created_at).toLocaleTimeString()
          : '-'}
      </TableCell>

      {/* VERIFICATION */}
      <TableCell sx={{ minWidth: 190 }}>
        {isPending ? (
          <Stack spacing={1}>
            <Chip
              label="Pending"
              color="warning"
              size="small"
              sx={{ width: 'fit-content' }}
            />

            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="contained"
                color="success"
                disabled={isVerifying}
                onClick={() => onApprove(row)}
              >
                {isVerifying ? 'Saving...' : 'Approve'}
              </Button>

              <Button
                size="small"
                variant="outlined"
                color="error"
                disabled={isVerifying}
                onClick={() => onReject(row)}
              >
                Reject
              </Button>
            </Stack>
          </Stack>
        ) : (
          <Stack spacing={0.5}>
            <Chip
              label={status}
              color={statusColor}
              size="small"
              sx={{ width: 'fit-content' }}
            />

            {row.verified_at && (
              <Typography
                variant="caption"
                color="text.secondary"
              >
                {new Date(row.verified_at).toLocaleString()}
              </Typography>
            )}

            {row.verified_by_name && (
              <Typography
                variant="caption"
                color="text.secondary"
              >
                By: {row.verified_by_name}
              </Typography>
            )}
          </Stack>
        )}
      </TableCell>
    </TableRow>
  );
}

UserTableRow.propTypes = {
  row: PropTypes.object.isRequired,
  rateDraft: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.number,
  ]),
  onRateChange: PropTypes.func.isRequired,
  onApprove: PropTypes.func.isRequired,
  onReject: PropTypes.func.isRequired,
  isVerifying: PropTypes.bool,
};
