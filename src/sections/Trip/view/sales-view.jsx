
import { useMemo, useState, useEffect, useCallback } from 'react';

import { useTheme } from '@mui/material/styles';
import {
  Box,
  Card,
  Grid,
  Alert,
  Stack,
  Table,
  Button,
  Dialog,
  Select,
  Divider,
  MenuItem,
  TableRow,
  Container,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  InputLabel,
  Typography,
  DialogTitle,
  FormControl,
  DialogActions,
  DialogContent,
  useMediaQuery,
  InputAdornment,
  TableContainer,
  TableSortLabel,
  TablePagination,
} from '@mui/material';

import {
  getallTrips,
  closeTripDay,
  getTripSales,
  verifyTripSale,
} from 'src/services/Trader.service';

import Scrollbar from 'src/components/scrollbar';

import UserCard from '../UserCard';
import UserTableRow from '../user-table-row';
import UserTableToolbar from '../user-table-toolbar';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'customer_name', label: 'Customer' },
  { id: 'cage_number', label: 'Cage' },
  { id: 'bird_count', label: 'Birds' },
  { id: 'weight', label: 'Weight' },
  { id: 'rate', label: 'Rate / KG' },
  { id: 'total_amount', label: 'Amount' },
  { id: 'payment_mode', label: 'Mode' },
  { id: 'cash_amount', label: 'Cash' },
  { id: 'upi_amount', label: 'UPI' },
  { id: 'created_at', label: 'Time' },
  { id: 'verification_status', label: 'Verification' },
];

const formatAmount = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const descendingComparator = (a, b, orderBy) => {
  const aValue = a[orderBy] ?? '';
  const bValue = b[orderBy] ?? '';

  if (bValue < aValue) return -1;
  if (bValue > aValue) return 1;

  return 0;
};

const getComparator = (order, orderBy) =>
  order === 'desc'
    ? (a, b) => descendingComparator(a, b, orderBy)
    : (a, b) => -descendingComparator(a, b, orderBy);

// ----------------------------------------------------------------------

export default function DaySalesPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  // Trip and sales
  const [trips, setTrips] = useState([]);
  const [sales, setSales] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState('');

  // Table
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [filterName, setFilterName] = useState('');
  const [order, setOrder] = useState('asc');
  const [orderBy, setOrderBy] = useState('customer_name');

  // Sale verification
  const [rateDrafts, setRateDrafts] = useState({});
  const [verifyingSaleId, setVerifyingSaleId] = useState(null);

  // Close day
  const [openCloseDay, setOpenCloseDay] = useState(false);
  const [dieselExpense, setDieselExpense] = useState('');
  const [otherExpense, setOtherExpense] = useState('');
  const [driverExpense, setDriverExpense] = useState('');
  const [purchaseRatePerKg, setPurchaseRatePerKg] = useState('');
  const [closingDay, setClosingDay] = useState(false);

  // Summary
  const [tripSummary, setTripSummary] = useState({
    collected: 0,
    sold: 0,
    remaining: 0,
  });

  const [paymentSummary, setPaymentSummary] = useState({
    cash: 0,
    upi: 0,
    subtotal: 0,
    notReceived: 0,
  });

  // ----------------------------------------------------------------------
  // FETCH TRIPS
  // ----------------------------------------------------------------------

  const fetchTrips = useCallback(async () => {
    try {
      const data = await getallTrips();

      const activeTrips = (Array.isArray(data) ? data : []).filter(
        (trip) => trip.status !== 'CLOSED'
      );

      setTrips(activeTrips);
    } catch (error) {
      console.error('Failed to fetch trips:', error);
    }
  }, []);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  // Restore previously selected trip
  useEffect(() => {
    if (!trips.length) return;

    const savedTrip = localStorage.getItem('selectedTripId');

    if (
      savedTrip &&
      trips.some((trip) => String(trip.id) === String(savedTrip))
    ) {
      setSelectedTrip(savedTrip);
    } else if (savedTrip) {
      localStorage.removeItem('selectedTripId');
    }
  }, [trips]);

  // ----------------------------------------------------------------------
  // FETCH SALES
  // ----------------------------------------------------------------------

  const fetchSales = useCallback(
    async (tripId) => {
      if (!tripId) return;

      try {
        const response = await getTripSales(tripId);
        const salesData = Array.isArray(response) ? response : [];

        setSales(salesData);

        // Birds summary
        const soldBirds = salesData.reduce(
          (sum, sale) => sum + Number(sale.bird_count || 0),
          0
        );

        const selectedTripData = trips.find(
          (trip) => Number(trip.id) === Number(tripId)
        );

        const collectedBirds = Number(
          selectedTripData?.total_birds || 0
        );

        setTripSummary({
          collected: collectedBirds,
          sold: soldBirds,
          remaining: collectedBirds - soldBirds,
        });

        // Existing payment calculations
        const cashTotal = salesData.reduce(
          (sum, sale) => sum + Number(sale.cash_amount || 0),
          0
        );

        const upiTotal = salesData.reduce(
          (sum, sale) => sum + Number(sale.upi_amount || 0),
          0
        );

        const subTotal = salesData.reduce(
          (sum, sale) => sum + Number(sale.total_amount || 0),
          0
        );

        const notReceived = subTotal - (cashTotal + upiTotal);

        setPaymentSummary({
          cash: cashTotal,
          upi: upiTotal,
          subtotal: subTotal,
          notReceived,
        });
      } catch (error) {
        console.error('Failed to fetch sales:', error);
      }
    },
    [trips]
  );

  useEffect(() => {
    if (selectedTrip) {
      fetchSales(selectedTrip);
    }
  }, [selectedTrip, fetchSales]);

  // ----------------------------------------------------------------------
  // TABLE FILTERING AND SORTING
  // ----------------------------------------------------------------------

  const handleSort = (property) => {
    const isAsc = orderBy === property && order === 'asc';

    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };

  const handleFilterByName = (event) => {
    setPage(0);
    setFilterName(event.target.value);
  };

  const filteredSales = useMemo(() => {
    const searchValue = filterName.trim().toLowerCase();

    const filtered = sales.filter((sale) => {
      if (!searchValue) return true;

      return (
        String(sale.customer_name || '')
          .toLowerCase()
          .includes(searchValue) ||
        String(sale.cage_number || '')
          .toLowerCase()
          .includes(searchValue) ||
        String(sale.bird_count || '')
          .toLowerCase()
          .includes(searchValue) ||
        String(sale.verification_status || '')
          .toLowerCase()
          .includes(searchValue)
      );
    });

    return [...filtered].sort(getComparator(order, orderBy));
  }, [sales, filterName, order, orderBy]);

  const visibleSales = useMemo(
    () =>
      filteredSales.slice(
        page * rowsPerPage,
        page * rowsPerPage + rowsPerPage
      ),
    [filteredSales, page, rowsPerPage]
  );

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setPage(0);
    setRowsPerPage(parseInt(event.target.value, 10));
  };

  // ----------------------------------------------------------------------
  // SALE VERIFICATION
  // ----------------------------------------------------------------------

  const pendingSales = useMemo(
    () =>
      sales.filter(
        (sale) =>
          sale.sell_type !== 'PAYMENT' &&
          sale.verification_status === 'PENDING'
      ),
    [sales]
  );

  const pendingSalesCount = pendingSales.length;

  const handleRateChange = (saleId, value) => {
    setRateDrafts((previous) => ({
      ...previous,
      [saleId]: value,
    }));
  };

  const handleVerifySale = async (row, action) => {
    if (!selectedTrip || !row?.id) {
      alert('Invalid sale or trip.');
      return;
    }

    if (row.verification_status !== 'PENDING') {
      alert('This sale has already been verified.');
      return;
    }

    let payload;

    if (action === 'APPROVE') {
      const rateValue =
        rateDrafts[row.id] !== undefined
          ? rateDrafts[row.id]
          : row.rate;

      const revisedRate = Number(rateValue);

      if (
        rateValue === '' ||
        rateValue === null ||
        !Number.isFinite(revisedRate) ||
        revisedRate < 0
      ) {
        alert('Please enter a valid sale rate.');
        return;
      }

      payload = {
        action: 'APPROVE',
        rate: revisedRate,
      };
    } else if (action === 'REJECT') {
      payload = {
        action: 'REJECT',
      };
    } else {
      return;
    }

    const confirmed = window.confirm(
      action === 'APPROVE'
        ? `Approve this sale at ₹${payload.rate} per KG?`
        : 'Are you sure you want to reject this sale?'
    );

    if (!confirmed) return;

    try {
      setVerifyingSaleId(row.id);

      await verifyTripSale(selectedTrip, row.id, payload);

      setRateDrafts((previous) => {
        const updated = { ...previous };
        delete updated[row.id];
        return updated;
      });

      await fetchSales(selectedTrip);

      alert(
        action === 'APPROVE'
          ? 'Sale approved successfully.'
          : 'Sale rejected successfully.'
      );
    } catch (error) {
      console.error('Sale verification failed:', error);

      alert(
        error?.response?.data?.message ||
          error?.message ||
          'Failed to verify sale.'
      );
    } finally {
      setVerifyingSaleId(null);
    }
  };

  const handleApproveSale = (row) =>
    handleVerifySale(row, 'APPROVE');

  const handleRejectSale = (row) =>
    handleVerifySale(row, 'REJECT');

  // ----------------------------------------------------------------------
  // CHANGE TRIP
  // ----------------------------------------------------------------------

  const handleChangeTrip = (tripId) => {
    setSelectedTrip(tripId);
    setSales([]);
    setRateDrafts({});
    setPage(0);

    if (tripId) {
      localStorage.setItem('selectedTripId', tripId);
    } else {
      localStorage.removeItem('selectedTripId');
    }
  };

  // ----------------------------------------------------------------------
  // CLOSE DAY
  // ----------------------------------------------------------------------

  const handleSubmitCloseDay = async () => {
    if (!selectedTrip) return;

    if (pendingSalesCount > 0) {
      alert(
        `You have ${pendingSalesCount} pending sale(s). Please approve or reject them before closing the day.`
      );
      return;
    }

    try {
      setClosingDay(true);

      const payload = {
        tripId: selectedTrip,
        diesel_expense: Number(dieselExpense || 0),
        other_expense: Number(otherExpense || 0),
        driver_expense: Number(driverExpense || 0),
        purchase_rate_per_kg: Number(purchaseRatePerKg || 0),
      };

      await closeTripDay(selectedTrip, payload);

      setOpenCloseDay(false);

      setDieselExpense('');
      setOtherExpense('');
      setDriverExpense('');
      setPurchaseRatePerKg('');

      setSales([]);
      setRateDrafts({});
      setSelectedTrip('');

      localStorage.removeItem('selectedTripId');

      await fetchTrips();

      alert('Day closed successfully.');
    } catch (error) {
      console.error('Failed to close day:', error);

      alert(
        error?.response?.data?.message ||
          error?.message ||
          'Failed to close day.'
      );
    } finally {
      setClosingDay(false);
    }
  };

  // ----------------------------------------------------------------------
  // EMPTY STATE
  // ----------------------------------------------------------------------

  const noSales = selectedTrip && sales.length === 0;

  // ----------------------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------------------

  return (
    <Container maxWidth="xxl">
      {/* PAGE HEADER */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'flex-start', md: 'center' }}
        justifyContent="space-between"
        spacing={2}
        mb={4}
      >
        <Typography variant="h4">Day Sales</Typography>

        <Stack
          direction="row"
          alignItems="center"
          spacing={2}
          sx={{ width: { xs: '100%', md: 'auto' } }}
        >
          <FormControl
            fullWidth
            sx={{ minWidth: { md: 280 } }}
          >
            <InputLabel>Select Trip</InputLabel>

            <Select
              value={selectedTrip}
              label="Select Trip"
              onChange={(event) => handleChangeTrip(event.target.value)}
            >
              <MenuItem value="">
                <em>Select a trip</em>
              </MenuItem>

              {trips.map((trip) => (
                <MenuItem key={trip.id} value={String(trip.id)}>
                  Trip{' '}
                  {new Date(trip.trip_date).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {' • '}
                  {trip.driver_name || 'Driver'}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {selectedTrip && (
            <Button
              color="error"
              variant="outlined"
              onClick={() => handleChangeTrip('')}
            >
              Change
            </Button>
          )}
        </Stack>
      </Stack>

      {/* TRIP SUMMARY */}
      {selectedTrip && (
        <Card sx={{ p: 2, mb: 3 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Stack
              direction="row"
              spacing={3}
              flexWrap="wrap"
              useFlexGap
            >
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Birds Collected
                </Typography>
                <Typography variant="h6" fontWeight={700}>
                  {tripSummary.collected}
                </Typography>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary">
                  Birds Sold
                </Typography>
                <Typography variant="h6" fontWeight={700}>
                  {tripSummary.sold}
                </Typography>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary">
                  Remaining Birds
                </Typography>
                <Typography
                  variant="h6"
                  fontWeight={700}
                  color={
                    tripSummary.remaining > 0
                      ? 'error.main'
                      : 'success.main'
                  }
                >
                  {tripSummary.remaining}
                </Typography>
              </Box>
            </Stack>

            <Button
              variant="outlined"
              onClick={() => fetchSales(selectedTrip)}
            >
              Refresh Sales
            </Button>
          </Stack>
        </Card>
      )}

      {/* PENDING VERIFICATION ALERT */}
      {selectedTrip && pendingSalesCount > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          <Typography fontWeight={600}>
            {pendingSalesCount} sale(s) waiting for verification.
          </Typography>

          Review the rates and approve or reject all pending sales before
          completing the day.
        </Alert>
      )}

      {/* SALES TABLE */}
      <Card>
        <UserTableToolbar
          numSelected={0}
          filterName={filterName}
          onFilterName={handleFilterByName}
        />

        <Divider />


{/* NO TRIP SELECTED */}
{!selectedTrip && (
  <Box sx={{ p: 5, textAlign: 'center' }}>
    <Typography variant="h6">
      No trip selected
    </Typography>
    <Typography color="text.secondary">
      Please select a trip to view its sales.
    </Typography>
  </Box>
)}

{/* NO SALES */}
{selectedTrip && noSales && (
  <Box sx={{ p: 5, textAlign: 'center' }}>
    <Typography variant="h6">
      No sales found
    </Typography>
    <Typography color="text.secondary">
      Sales will appear here once birds are sold.
    </Typography>
  </Box>
)}

{/* MOBILE VIEW */}
{selectedTrip && !noSales && isMobile && (
  <Stack spacing={2} sx={{ p: 2 }}>
    {visibleSales.map((row) => (
      <UserCard
        key={row.id}
        row={row}
        rateDraft={rateDrafts[row.id]}
        onRateChange={handleRateChange}
        onApprove={handleApproveSale}
        onReject={handleRejectSale}
        isVerifying={verifyingSaleId === row.id}
      />
    ))}

    {filteredSales.length === 0 && (
      <Typography
        textAlign="center"
        color="text.secondary"
        sx={{ py: 4 }}
      >
        No matching sales found.
      </Typography>
    )}
  </Stack>
)}

{/* DESKTOP VIEW */}
{selectedTrip && !noSales && !isMobile && (
  <Scrollbar>
    <TableContainer>
      <Table sx={{ minWidth: 1250 }}>
        <TableHead>
          <TableRow>
            {TABLE_HEAD.map((head) => (
              <TableCell
                key={head.id}
                sortDirection={
                  orderBy === head.id ? order : false
                }
              >
                <TableSortLabel
                  active={orderBy === head.id}
                  direction={orderBy === head.id ? order : 'asc'}
                  onClick={() => handleSort(head.id)}
                >
                  {head.label}
                </TableSortLabel>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>

        <TableBody>
          {visibleSales.map((row) => (
            <UserTableRow
              key={row.id}
              row={row}
              rateDraft={rateDrafts[row.id]}
              onRateChange={handleRateChange}
              onApprove={handleApproveSale}
              onReject={handleRejectSale}
              isVerifying={verifyingSaleId === row.id}
            />
          ))}

          {filteredSales.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={TABLE_HEAD.length}
                align="center"
                sx={{ py: 5 }}
              >
                No matching sales found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  </Scrollbar>
)}


        {/* PAGINATION */}
        {selectedTrip && (
          <TablePagination
            component="div"
            page={page}
            count={filteredSales.length}
            rowsPerPage={rowsPerPage}
            onPageChange={handleChangePage}
            rowsPerPageOptions={[5, 10, 25, 50]}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        )}

        {/* PAYMENT SUMMARY */}
        {selectedTrip && sales.length > 0 && (
          <Card
            variant="outlined"
            sx={{
              m: 2,
              px: 3,
              py: 2,
              borderRadius: 2,
              backgroundColor: 'background.neutral',
            }}
          >
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={6} md={3}>
                <Typography variant="caption" color="text.secondary">
                  Cash
                </Typography>
                <Typography fontWeight={700} color="success.main">
                  ₹{formatAmount(paymentSummary.cash)}
                </Typography>
              </Grid>

              <Grid item xs={6} md={3}>
                <Typography variant="caption" color="text.secondary">
                  UPI
                </Typography>
                <Typography fontWeight={700} color="info.main">
                  ₹{formatAmount(paymentSummary.upi)}
                </Typography>
              </Grid>

              <Grid item xs={6} md={3}>
                <Typography variant="caption" color="text.secondary">
                  Subtotal
                </Typography>
                <Typography fontWeight={700}>
                  ₹{formatAmount(paymentSummary.subtotal)}
                </Typography>
              </Grid>

              <Grid item xs={6} md={3}>
                <Typography variant="caption" color="text.secondary">
                  Not Received
                </Typography>
                <Typography
                  fontWeight={700}
                  color={
                    paymentSummary.notReceived > 0
                      ? 'error.main'
                      : 'success.main'
                  }
                >
                  ₹{formatAmount(paymentSummary.notReceived)}
                </Typography>
              </Grid>
            </Grid>
          </Card>
        )}

        {/* COMPLETE DAY */}
        {selectedTrip && sales.length > 0 && (
          <Box sx={{ px: 2, pb: 2 }}>
            <Divider sx={{ mb: 2 }} />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
              spacing={2}
            >
              {pendingSalesCount > 0 ? (
                <Typography color="error.main" fontWeight={600}>
                  Verify all pending sales before closing this trip.
                </Typography>
              ) : (
                <Typography color="success.main" fontWeight={600}>
                  All sales have been verified.
                </Typography>
              )}

              <Button
                variant="contained"
                color="success"
                size="large"
                disabled={pendingSalesCount > 0}
                onClick={() => setOpenCloseDay(true)}
              >
                Complete Day
              </Button>
            </Stack>
          </Box>
        )}
      </Card>

      {/* CLOSE DAY DIALOG */}
      <Dialog
        open={openCloseDay}
        onClose={() => {
          if (!closingDay) setOpenCloseDay(false);
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Close Day – Trip #{selectedTrip}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Diesel Expense"
              type="number"
              fullWidth
              value={dieselExpense}
              onChange={(event) => setDieselExpense(event.target.value)}
              inputProps={{ min: 0, step: '0.01' }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    ₹
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              label="Other Expense"
              type="number"
              fullWidth
              value={otherExpense}
              onChange={(event) => setOtherExpense(event.target.value)}
              inputProps={{ min: 0, step: '0.01' }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    ₹
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              label="Driver Expense"
              type="number"
              fullWidth
              value={driverExpense}
              onChange={(event) => setDriverExpense(event.target.value)}
              inputProps={{ min: 0, step: '0.01' }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    ₹
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              label="Purchase Rate per KG"
              type="number"
              fullWidth
              value={purchaseRatePerKg}
              onChange={(event) =>
                setPurchaseRatePerKg(event.target.value)
              }
              inputProps={{ min: 0, step: '0.01' }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    ₹
                  </InputAdornment>
                ),
              }}
            />

            {pendingSalesCount > 0 && (
              <Alert severity="error">
                There are still {pendingSalesCount} pending sales.
                The day cannot be closed.
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setOpenCloseDay(false)}
            color="inherit"
            disabled={closingDay}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="success"
            onClick={handleSubmitCloseDay}
            disabled={closingDay || pendingSalesCount > 0}
          >
            {closingDay ? 'Closing...' : 'Confirm & Close Day'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
