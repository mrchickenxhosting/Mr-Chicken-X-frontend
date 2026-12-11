
import { useRef, useState, useEffect } from 'react';
import { Marker, GoogleMap, useJsApiLoader } from '@react-google-maps/api';

import {
  Card,
  Grid,
  Stack,
  Dialog,
  Button,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  Autocomplete,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { updateFarmLocation } from 'src/services/Trader.service';
import {
  resetCage,
  getTripCages,
  addCageEntry,
  completeTrip,
  removeWeakBirds,
  getassignedTrips,
} from 'src/services/Driver.service';

// ----------------------------------------------------------------------

const COLORS = ['RED', 'BLUE', 'BLACK'];
const ALL_COLORS = ['DEFAULT', ...COLORS];

const COLOR_BUTTON_MAP = {
  DEFAULT: 'inherit',
  RED: 'error',
  BLUE: 'info',
  BLACK: 'inherit',
};

const COLOR_DOT_MAP = {
  DEFAULT: 'grey.500',
  RED: 'error.main',
  BLUE: 'info.main',
  BLACK: 'grey.800',
};

const FALLBACK_CENTER = { lat: 23.0225, lng: 72.5714 };

// ----------------------------------------------------------------------

export default function TripCageEntry() {
  const [trips, setTrips] = useState([]);
  const [trip, setTrip] = useState(null);
  const [saving, setSaving] = useState(false);

  const [selectedCage, setSelectedCage] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);

  const [openDialog, setOpenDialog] = useState(false);
  const [isPostLiftEdit, setIsPostLiftEdit] = useState(false);

  const [openLocationDialog, setOpenLocationDialog] = useState(false);
  const [coords, setCoords] = useState(null);

  const [openColorSelect, setOpenColorSelect] = useState(false);

  // Weak bird / mortality states
  const [openWeakBirdDialog, setOpenWeakBirdDialog] = useState(false);
  const [weakBirdSaving, setWeakBirdSaving] = useState(false);

  const [weakBirdForm, setWeakBirdForm] = useState({
    color: '',
    bird_count: '',
    reason: 'WEAK',
  });

  const [cageData, setCageData] = useState({});
  const [cageXCount, setCageXCount] = useState(0);

  const [form, setForm] = useState({
    chickens: '',
    weight: '',
  });

  // Prevent normal single-click from firing before double-click.
  const clickTimer = useRef(null);

  const cageCount = Number(trip?.max_capacity_cages) || 0;

  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_KEY,
  });

  const isLifted = trip?.status === 'LIFTED';

  // ----------------------------------------------------------------------
  // LOAD ASSIGNED TRIPS

  useEffect(() => {
    getassignedTrips()
      .then((res) => setTrips(res || []))
      .catch(() => alert('Failed to load assigned trips'));

    return () => {
      if (clickTimer.current) {
        clearTimeout(clickTimer.current);
      }
    };
  }, []);

  // ----------------------------------------------------------------------
  // GET AVAILABLE COLOURS IN A CAGE
  // NEW API STRUCTURE:
  // cageData[cageNo].colors[color]

  const getAvailableCageColors = (cageNo) => {
    const cage = cageData[cageNo];

    if (!cage?.colors) return [];

    return ALL_COLORS.filter(
      (color) =>
        Array.isArray(cage.colors[color]) &&
        cage.colors[color].length > 0
    );
  };

  // ----------------------------------------------------------------------
  // GET CAGE X COUNT FROM API RESPONSE

  const getCageXCountFromResponse = (response, data) => {
    const directCount =
      response?.cage_x_count ??
      response?.cageXCount ??
      data?.cage_x_count ??
      data?.cageXCount;

    if (directCount !== undefined && directCount !== null) {
      return Number(directCount) || 0;
    }

    // Fallback: read the count from cage entries if provided.
    return Object.values(data || {}).reduce(
      (maximum, cage) =>
        Math.max(maximum, Number(cage?.cage_x_count) || 0),
      0
    );
  };

  // ----------------------------------------------------------------------
  // LOAD / REFRESH CAGE DATA

  const refreshCageData = async (tripId) => {
    const response = await getTripCages(tripId);

    const data = response?.cageData || response?.cages || {};

    setCageData(data);

    const backendCageXCount = getCageXCountFromResponse(
      response,
      data
    );

    setCageXCount(backendCageXCount);
  };

  // ----------------------------------------------------------------------
  // TRIP SELECT

  const handleTripChange = async (_, value) => {
    setTrip(value);
    setCageData({});
    setCageXCount(0);
    setSelectedCage(null);
    setSelectedColor(null);

    if (!value) return;

    try {
      await refreshCageData(value.id);
    } catch {
      alert('Failed to load cages');
    }
  };

  // ----------------------------------------------------------------------
  // OPEN NORMAL CAGE ENTRY

  const handleCageClick = (cageNo) => {
    setSelectedCage(cageNo);
    setSelectedColor(null);
    setIsPostLiftEdit(isLifted);

    const cage = cageData[cageNo];
    const defaultEntries = cage?.colors?.DEFAULT || [];

    if (defaultEntries.length > 0) {
      const lastEntry = defaultEntries[defaultEntries.length - 1];

      setForm({
        chickens: lastEntry.chickens ?? '',
        weight: lastEntry.weight ?? '',
      });
    } else {
      setForm({ chickens: '', weight: '' });
    }

    setOpenDialog(true);
  };

  // ----------------------------------------------------------------------
  // DOUBLE CLICK - OPEN WEAK BIRD DIALOG

  const handleCageDoubleClick = (cageNo) => {
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }

    if (isLifted) {
      alert('Weak bird removal is only allowed before completing lifting.');
      return;
    }

    const availableColors = getAvailableCageColors(cageNo);

    if (availableColors.length === 0) {
      alert('Please add birds to this cage before removing birds.');
      return;
    }

    setSelectedCage(cageNo);

    setWeakBirdForm({
      color: availableColors.length === 1 ? availableColors[0] : '',
      bird_count: '',
      reason: 'WEAK',
    });

    setOpenWeakBirdDialog(true);
  };

  // ----------------------------------------------------------------------
  // CAGE CLICK HANDLERS

  const handleCageSingleClick = (cageNo) => {
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
    }

    clickTimer.current = setTimeout(() => {
      handleCageClick(cageNo);
      clickTimer.current = null;
    }, 250);
  };

  // ----------------------------------------------------------------------
  // REMOVE WEAK BIRDS / MORTALITY

  const handleRemoveWeakBirds = async () => {
    const quantity = Number(weakBirdForm.bird_count);

    const availableColors = getAvailableCageColors(selectedCage);

    if (availableColors.length === 0) {
      alert('This cage has no bird entries.');
      return;
    }

    if (
      !weakBirdForm.color ||
      !availableColors.includes(weakBirdForm.color)
    ) {
      alert('Please select a valid bird colour.');
      return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      alert('Please enter a valid bird quantity.');
      return;
    }

    if (!weakBirdForm.reason) {
      alert('Please select a reason.');
      return;
    }

    try {
      setWeakBirdSaving(true);

      await removeWeakBirds({
        tripId: trip.id,
        cageNumber: selectedCage,
        color: weakBirdForm.color,
        bird_count: quantity,
        reason: weakBirdForm.reason,
      });

      await refreshCageData(trip.id);

      setOpenWeakBirdDialog(false);

      alert(
        `${quantity} bird(s) recorded successfully.\nReason: ${weakBirdForm.reason}`
      );
    } catch (err) {
      alert(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to record weak birds'
      );
    } finally {
      setWeakBirdSaving(false);
    }
  };

  // ----------------------------------------------------------------------
  // COLOR SELECT FOR NORMAL ENTRY

  const selectColor = (color) => {
    setSelectedColor(color);

    const colorEntries =
      cageData[selectedCage]?.colors?.[color] || [];

    const entry = colorEntries[colorEntries.length - 1];

    setForm(
      entry
        ? {
            chickens: entry.chickens ?? '',
            weight: entry.weight ?? '',
          }
        : { chickens: '', weight: '' }
    );
  };

  // ----------------------------------------------------------------------
  // SAVE NORMAL CAGE ENTRY

  const handleSave = async () => {
    const color = selectedColor || 'DEFAULT';

    const existingEntries =
      cageData[selectedCage]?.colors?.[color] || [];

    const existing = existingEntries[existingEntries.length - 1];

    if (isPostLiftEdit && existing) {
      if (Number(form.chickens) < Number(existing.chickens)) {
        alert('❌ Cannot reduce bird count after lifting');
        return;
      }

      if (Number(form.weight) < Number(existing.weight)) {
        alert('❌ Cannot reduce weight after lifting');
        return;
      }
    }

    try {
      setSaving(true);

      await addCageEntry({
        tripId: trip.id,
        cageNumber: selectedCage,
        color,
        bird_count: Number(form.chickens),
        weight: Number(form.weight),
        isPostLiftEdit,
      });

      // Refresh from backend to preserve replacement metadata.
      await refreshCageData(trip.id);

      setOpenDialog(false);
    } catch (err) {
      alert(
        err?.response?.data?.message ||
          '❌ Failed to save'
      );
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------------------------------------
  // LOCATION

  const openAddLocation = () => {
    if (trip?.farmer_latitude && trip?.farmer_longitude) {
      setCoords({
        lat: Number(trip.farmer_latitude),
        lng: Number(trip.farmer_longitude),
      });
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          setCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        () => setCoords(FALLBACK_CENTER)
      );
    } else {
      setCoords(FALLBACK_CENTER);
    }

    setOpenLocationDialog(true);
  };

  const saveUpdatedLocation = async () => {
    try {
      await updateFarmLocation(trip.farm_id, {
        latitude: coords.lat,
        longitude: coords.lng,
      });

      alert('✅ Farmer location updated successfully');
      setOpenLocationDialog(false);
    } catch {
      alert('❌ Failed to update location');
    }
  };

  // ----------------------------------------------------------------------
  // RESET CAGE

  const handleResetCage = async () => {
    if (isLifted) return;

    try {
      await resetCage({
        tripId: trip.id,
        cageNumber: selectedCage,
      });

      await refreshCageData(trip.id);

      setOpenDialog(false);
    } catch (err) {
      alert(
        err?.response?.data?.message ||
          'Failed to reset cage'
      );
    }
  };

  // ----------------------------------------------------------------------
  // TOTALS
  // NEW API STRUCTURE:
  // cage.colors contains the colour entry arrays.

  const getTotals = (cage) => {
    if (!cage?.colors) {
      return { chickens: 0, weight: 0 };
    }

    return Object.values(cage.colors)
      .filter(Array.isArray)
      .flat()
      .reduce(
        (a, c) => ({
          chickens: a.chickens + Number(c.chickens || 0),
          weight: a.weight + Number(c.weight || 0),
        }),
        { chickens: 0, weight: 0 }
      );
  };

  const overallTotals = Object.entries(cageData)
    .filter(
      ([key, value]) =>
        /^\d+$/.test(key) &&
        value &&
        typeof value === 'object'
    )
    .reduce(
      (a, [, cage]) => {
        const totals = getTotals(cage);

        return {
          chickens: a.chickens + totals.chickens,
          weight: a.weight + totals.weight,
        };
      },
      { chickens: 0, weight: 0 }
    );

  // ----------------------------------------------------------------------
  // REPLACEMENT COUNT FOR EACH CAGE

const getReplacementCount = (cageNo) =>
  Number(cageData[cageNo]?.replacement_count || 0);

  // ----------------------------------------------------------------------
  // COMPLETE LIFTING

  const handleCompleteLifting = async () => {
    if (!window.confirm('Are you sure you want to complete lifting?')) {
      return;
    }

    try {
      setSaving(true);

      const res = await completeTrip(trip.id);

      alert(
        `Trip Lifted!\nBirds: ${res.totalBirds}\nWeight: ${res.totalWeight}`
      );

      setTrip({ ...trip, status: 'LIFTED' });
    } catch (err) {
      alert(
        err?.response?.data?.message ||
          'Failed to complete lifting'
      );
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------------------------------------
  // UI

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Trip Cage Entry</Typography>

      {/* TRIP SELECTION */}

      <Stack direction="row" spacing={2} alignItems="center">
        <Autocomplete
          sx={{ flex: 1 }}
          options={trips}
          value={trip}
          onChange={handleTripChange}
          getOptionLabel={(o) => {
            if (!o) return '';

            const sourceName =
              o.source_type === 'driver'
                ? `🚛 ${o.source_driver_name || '-'}`
                : `👨‍🌾 ${o.farmer_name || '-'}`;

            return `Trip #${o.id} • ${o.total_birds} birds • ${sourceName}`;
          }}
          renderInput={(p) => (
            <TextField {...p} label="Select Trip" />
          )}
        />

        {trip && (
          <Button variant="contained" onClick={openAddLocation}>
            Add Location
          </Button>
        )}
      </Stack>

      {/* CAGES */}

      {trip && (
        <Grid container spacing={2}>
          {Array.from({ length: cageCount }).map((_, i) => {
            const cageNo = i + 1;
            const cage = cageData[cageNo];
            const totals = getTotals(cage);
            const replacementCount = getReplacementCount(cageNo);

            const normalBirdCount = Math.max(
              0,
              totals.chickens - replacementCount
            );

            const availableColors = getAvailableCageColors(cageNo);

            return (
              <Grid item xs={4} sm={3} md={2} lg={1.5} key={cageNo}>
                <Card
                  onClick={() => handleCageSingleClick(cageNo)}
                  onDoubleClick={() => handleCageDoubleClick(cageNo)}
                  sx={{
                    height: 110,
                    cursor: 'pointer',
                    bgcolor: cage ? 'success.light' : 'background.neutral',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    userSelect: 'none',
                    border: replacementCount
                      ? '2px solid #FBC02D'
                      : 'none',
                  }}
                >
                  {/* COLOUR DOTS */}

                  <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                    }}
                  >
                    {ALL_COLORS.map(
                      (color) =>
                        availableColors.includes(color) && (
                          <Stack
                            key={color}
                            sx={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              bgcolor: COLOR_DOT_MAP[color],
                            }}
                          />
                        )
                    )}
                  </Stack>

                  {/* REPLACEMENT INDICATOR */}

                  {replacementCount > 0 && (
                    <Typography
                      variant="caption"
                      sx={{
                        position: 'absolute',
                        top: 5,
                        left: 6,
                        bgcolor: '#FBC02D',
                        color: '#212121',
                        fontWeight: 800,
                        px: 0.7,
                        borderRadius: 1,
                      }}
                    >
                      +{replacementCount}
                    </Typography>
                  )}

                  <Stack alignItems="center" spacing={0.3}>
                    <Typography variant="subtitle2">
                      #{cageNo}
                    </Typography>

                    {cage && (
                      <>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                        >
                          <Typography variant="caption" fontWeight={700}>
                            🐔 {normalBirdCount}
                          </Typography>

                          {replacementCount > 0 && (
                            <Typography
                              variant="caption"
                              fontWeight={800}
                              sx={{
                                color: '#ED9B00',
                                bgcolor: '#FFF3CD',
                                px: 0.5,
                                borderRadius: 0.5,
                              }}
                            >
                              +{replacementCount}
                            </Typography>
                          )}
                        </Stack>

                        <Typography variant="caption">
                          ⚖ {totals.weight.toFixed(2)} kg
                        </Typography>
                      </>
                    )}
                  </Stack>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* CAGE X TRACKER */}

      {trip && (
        <Card
          sx={{
            p: 2,
            border: '2px dashed',
            borderColor: 'warning.main',
            bgcolor: 'warning.lighter',
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Stack spacing={0.5}>
              <Typography variant="h6">
                Cage X
              </Typography>

              <Typography variant="caption" color="text.secondary">
                Replacement birds only • No weight recorded
              </Typography>
            </Stack>

            <Typography
              variant="h5"
              fontWeight="bold"
              color="warning.dark"
            >
              🐔 {cageXCount} birds
            </Typography>
          </Stack>
        </Card>
      )}

      {/* TOTALS */}

      {trip && (
        <Card sx={{ p: 2 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={3}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            <Typography>
              <b>Total Birds:</b> {overallTotals.chickens}
            </Typography>

            <Typography>
              <b>Total Weight:</b> {overallTotals.weight.toFixed(2)} kg
            </Typography>

            <Button
              variant="contained"
              color="success"
              disabled={isLifted || saving}
              onClick={handleCompleteLifting}
            >
              {saving ? 'Please wait...' : 'Complete Lifting'}
            </Button>
          </Stack>
        </Card>
      )}

      {/* NORMAL CAGE ENTRY DIALOG */}

      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>
            Cage #{selectedCage}
            {isPostLiftEdit && ' ⚠️ Post-Lift Edit'}
          </span>

          <Stack direction="row" alignItems="center" spacing={1}>
            {selectedColor && (
              <>
                <Stack
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: COLOR_DOT_MAP[selectedColor] || 'transparent',
                  }}
                />

                <Typography variant="caption">
                  {selectedColor}
                </Typography>
              </>
            )}

            {!selectedColor && (
              <Typography variant="caption" color="text.secondary">
                Normal
              </Typography>
            )}
          </Stack>
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Birds"
              type="number"
              value={form.chickens}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  chickens: e.target.value,
                }))
              }
            />

            <TextField
              label="Weight (kg)"
              type="number"
              value={form.weight}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  weight: e.target.value,
                }))
              }
            />
          </Stack>
        </DialogContent>

        <Button
          variant="text"
          onClick={() => setOpenColorSelect(true)}
        >
          + Add more birds
        </Button>

        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>
            Cancel
          </Button>

          <Button
            color="error"
            disabled={isLifted}
            onClick={handleResetCage}
          >
            Reset Cage
          </Button>

          <Button
            variant="contained"
            onClick={handleSave}
            disabled={
              !form.chickens ||
              !form.weight ||
              saving
            }
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* WEAK BIRD / MORTALITY DIALOG */}

      <Dialog
        open={openWeakBirdDialog}
        onClose={() => {
          if (!weakBirdSaving) {
            setOpenWeakBirdDialog(false);
          }
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Cage #{selectedCage} – Bird Removal
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} mt={1}>
            <Typography variant="body2" color="text.secondary">
              Select the colour from which weak or mortality birds
              are being removed.
            </Typography>

            {/* SHOW COLOUR SELECTOR ONLY WHEN MULTIPLE COLOURS EXIST */}

            {getAvailableCageColors(selectedCage).length > 1 && (
              <>
                <Typography variant="subtitle2">
                  Select Bird Colour *
                </Typography>

                <Stack direction="row" spacing={1} flexWrap="wrap">
                  {getAvailableCageColors(selectedCage).map((color) => (
                    <Button
                      key={color}
                      variant={
                        weakBirdForm.color === color
                          ? 'contained'
                          : 'outlined'
                      }
                      color={COLOR_BUTTON_MAP[color]}
                      onClick={() =>
                        setWeakBirdForm((prev) => ({
                          ...prev,
                          color,
                        }))
                      }
                    >
                      {color}
                    </Button>
                  ))}
                </Stack>
              </>
            )}

            {/* SHOW AUTOMATICALLY SELECTED COLOUR */}

            {getAvailableCageColors(selectedCage).length === 1 && (
              <Typography variant="body2">
                Bird Colour: <b>{weakBirdForm.color}</b>
              </Typography>
            )}

            <TextField
              label="Number of Birds"
              type="number"
              fullWidth
              required
              value={weakBirdForm.bird_count}
              inputProps={{ min: 1, step: 1 }}
              onChange={(e) =>
                setWeakBirdForm((prev) => ({
                  ...prev,
                  bird_count: e.target.value,
                }))
              }
            />

            <TextField
              select
              label="Reason"
              fullWidth
              required
              value={weakBirdForm.reason}
              onChange={(e) =>
                setWeakBirdForm((prev) => ({
                  ...prev,
                  reason: e.target.value,
                }))
              }
            >
              <MenuItem value="WEAK">Weak Bird</MenuItem>
              <MenuItem value="MORTALITY">Mortality</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setOpenWeakBirdDialog(false)}
            disabled={weakBirdSaving}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="warning"
            onClick={handleRemoveWeakBirds}
            disabled={
              weakBirdSaving ||
              !weakBirdForm.color ||
              !weakBirdForm.bird_count ||
              !Number.isInteger(Number(weakBirdForm.bird_count)) ||
              Number(weakBirdForm.bird_count) <= 0
            }
          >
            {weakBirdSaving ? 'Saving...' : 'Confirm Removal'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* SELECT BIRD TYPE DIALOG */}

      <Dialog
        open={openColorSelect}
        onClose={() => setOpenColorSelect(false)}
      >
        <DialogTitle>Select Bird Type</DialogTitle>

        <DialogContent>
          <Stack direction="row" spacing={2} mt={1}>
            {COLORS.map((color) => (
              <Button
                key={color}
                variant="contained"
                color={COLOR_BUTTON_MAP[color]}
                onClick={() => {
                  selectColor(color);
                  setOpenColorSelect(false);
                }}
              >
                {color}
              </Button>
            ))}
          </Stack>
        </DialogContent>
      </Dialog>

      {/* LOCATION DIALOG */}

      <Dialog
        open={openLocationDialog}
        onClose={() => setOpenLocationDialog(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Update Farmer Location</DialogTitle>

        <DialogContent sx={{ height: 450 }}>
          {isLoaded && coords && (
            <GoogleMap
              mapContainerStyle={{
                width: '100%',
                height: '100%',
              }}
              center={coords}
              zoom={15}
              onClick={(e) =>
                setCoords({
                  lat: e.latLng.lat(),
                  lng: e.latLng.lng(),
                })
              }
            >
              <Marker position={coords} />
            </GoogleMap>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpenLocationDialog(false)}>
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={saveUpdatedLocation}
            disabled={!coords}
          >
            Save Location
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
