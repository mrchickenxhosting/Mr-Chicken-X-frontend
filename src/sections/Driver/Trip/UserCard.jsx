
import { useState } from 'react';
import PropTypes from 'prop-types';

import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Popover from '@mui/material/Popover';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import DialogContentText from '@mui/material/DialogContentText';

import { getTripDC } from 'src/services/Trader.service';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';

// ----------------------------------------------------------------------

export default function TripCard({
  row,
  onEdit,
  onCloseTrip,
  onDeleteTrip,
  onOpenBrokerDialog,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);

  const sourceType = String(row.source_type || 'farmer').toLowerCase();
  const isBrokerTrip = sourceType === 'broker';
  const isDriverTrip = sourceType === 'driver';

  const handleOpenMenu = (event) => {
    setOpenMenu(event.currentTarget);
  };

  const handleCloseMenu = () => {
    setOpenMenu(null);
  };

  const handleCloseConfirm = () => {
    onCloseTrip(row.id);
    setOpenDialog(false);
    handleCloseMenu();
  };

  const handleDelete = () => {
    onDeleteTrip(row.id);
    handleCloseMenu();
  };

  const statusColor = (status) => {
    switch (status) {
      case 'CREATED':
        return 'info';
      case 'IN_PROGRESS':
        return 'warning';
      case 'CLOSED':
        return 'success';
      case 'CANCELLED':
        return 'error';
      default:
        return 'default';
    }
  };

  const getGoogleMapLink = () => {
    if (row.farmer_latitude && row.farmer_longitude) {
      return `https://www.google.com/maps?q=${row.farmer_latitude},${row.farmer_longitude}`;
    }

    const location = row.farm_location || row.farmer_location;

    if (location) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        location
      )}`;
    }

    return null;
  };

  const generateTripWhatsAppMessage = () => `
🚚 *Trip Details*

📅 Date: ${
    row.trip_date
      ? new Date(row.trip_date).toLocaleDateString('en-IN')
      : '-'
}
⏰ Time: ${row.trip_time || '-'}

📍 Location: ${row.farm_location || row.farmer_location || '-'}

${getGoogleMapLink() ? `🗺️ Open in Maps: ${getGoogleMapLink()}` : ''}

👨‍🌾 Farmer: ${row.farmer_name || '-'}
📞 Farmer Contact: ${row.farmer_mobile || '-'}

🚛 Driver: ${row.driver_name || '-'}
📞 Driver Contact: ${row.driver_mobile || '-'}

${row.lifter_name ? `🧍 Lifter: ${row.lifter_name}
📞 Lifter Contact: ${row.lifter_mobile || '-'}` : ''}

${row.contact_name ? `👤 Contact Person: ${row.contact_name}
📞 Contact No: ${row.contact_phone || '-'}` : ''}

🐔 Total Birds: ${row.total_birds ?? '-'}

— Dispatch Team
`;

  const handleWhatsApp = () => {
    if (!row.driver_mobile) return;

    const phone = `91${String(row.driver_mobile).replace(/\D/g, '')}`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(
      generateTripWhatsAppMessage()
    )}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  };


  // ----------------------------------------------------------------------
  // Delivery Challan helpers
  // ----------------------------------------------------------------------

  const escapeHtml = (value) =>
    String(value ?? '-').replace(/[&<>"']/g, (char) => {
      const entities = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return entities[char];
    });

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    });



const handleShowDC = async () => {
  if (String(row.status || '').toUpperCase() !== 'CLOSED') return;

  // Open synchronously from the click to avoid popup blocking.
  const dcWindow = window.open('', '_blank');

  if (!dcWindow) {
    window.alert('Please allow pop-ups to open the Delivery Challan.');
    return;
  }

  dcWindow.document.open();
  dcWindow.document.write(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Delivery Challan - Trip #${escapeHtml(row.id)}</title>
        <style>
          body {
            margin: 0;
            padding: 32px;
            background: #080808;
            color: #f5f5f5;
            font-family: Arial, Helvetica, sans-serif;
          }
          .container { max-width: 1000px; margin: 0 auto; }
          .muted { color: #aaa; }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 16px;
            flex-wrap: wrap;
          }
          h1 { margin: 0 0 8px; font-size: 30px; }
          .actions { display: flex; gap: 10px; margin: 24px 0; }
          button {
            padding: 12px 18px;
            border: 0;
            border-radius: 7px;
            font-weight: bold;
            cursor: pointer;
          }
          .print { background: #fff; color: #111; }
          .close { background: #292929; color: #fff; }
          .details, .summary {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
            margin: 24px 0;
          }
          .summary { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .card {
            background: #171717;
            border: 1px solid #333;
            border-radius: 10px;
            padding: 16px;
            min-width: 0;
          }
          .label { color: #aaa; font-size: 12px; margin-bottom: 7px; }
          .value {
            font-size: 18px;
            font-weight: bold;
            overflow-wrap: anywhere;
          }
          .summary .value { font-size: 26px; margin-top: 10px; }
          .table-wrap { overflow-x: auto; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 18px;
          }
          th, td {
            padding: 13px;
            border-bottom: 1px solid #333;
            text-align: left;
          }
          th { background: #202020; }
          .right { text-align: right; }
          .empty { color: #aaa; text-align: center; }
          .footer {
            margin-top: 35px;
            border-top: 1px solid #333;
            padding-top: 16px;
            color: #aaa;
            font-size: 12px;
          }

          @media(max-width: 600px) {
            body { padding: 16px; }
            .details, .summary { grid-template-columns: 1fr; }
          }

          @media print {
            body { background: #fff; color: #111; padding: 0; }
            .actions { display: none; }
            .card, th { background: #fff; color: #111; }
            .card, th, td { border-color: #bbb; }
            .muted, .label, .footer { color: #555; }
            .table-wrap { overflow: visible; }
            tr { break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <main class="container">
          <h1>Delivery Challan</h1>
          <p>Loading trip details...</p>
        </main>
      </body>
    </html>
  `);
  dcWindow.document.close();

  try {
    const response = await getTripDC(row.id);

    // Supports Axios response, { success, data }, or a direct payload.
    const responseBody = response?.data ?? response;

    if (responseBody?.success === false) {
      throw new Error(
        responseBody.message || 'Unable to load Delivery Challan.'
      );
    }

    const dc = responseBody?.data ?? responseBody;

    if (!dc || typeof dc !== 'object') {
      throw new Error(
        'The server returned an invalid Delivery Challan response.'
      );
    }

    const cages = Array.isArray(dc.cages) ? dc.cages : [];

    const rawDate = dc.trip_date || row.trip_date;

    const date =
      rawDate && !Number.isNaN(new Date(rawDate).getTime())
        ? new Date(rawDate).toLocaleDateString('en-IN')
        : '-';

    const rawTime = String(dc.trip_time || row.trip_time || '').trim();
    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);

    const time = timeMatch
      ? new Date(
          2000,
          0,
          1,
          Number(timeMatch[1]),
          Number(timeMatch[2])
        ).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
      : rawTime || '-';

    const totalCages = Number(dc.total_cages ?? cages.length);

    const totalBirds = Number(
      dc.total_birds ??
        cages.reduce(
          (sum, cage) => sum + Number(cage.total_birds || 0),
          0
        )
    );

    const totalWeight = Number(
      dc.total_weight ??
        cages.reduce(
          (sum, cage) => sum + Number(cage.total_weight || 0),
          0
        )
    );

    // Replacement and removal totals.
    const cageXCount = Number(
      dc.cage_x_count ??
        cages.reduce(
          (sum, cage) => sum + Number(cage.replacement_count || 0),
          0
        )
    );

    const totalWeakBirdsRemoved = Number(
      dc.total_weak_birds_removed ??
        cages.reduce(
          (sum, cage) => sum + Number(cage.weak_birds_removed || 0),
          0
        )
    );

    const totalMortalityBirdsRemoved = Number(
      dc.total_mortality_birds_removed ??
        cages.reduce(
          (sum, cage) => sum + Number(cage.mortality_birds_removed || 0),
          0
        )
    );

    // Purchase cost is calculated at trip level, not per cage.
    const purchaseRatePerKg = Number(dc.purchase_rate_per_kg ?? 0);

    const totalPurchaseCost = Number(
      (
        dc.total_purchase_cost ??
        totalWeight * purchaseRatePerKg
      ).toFixed(2)
    );

    const tripId = dc.trip_id ?? row.id;
    const companyName = dc.trader_name || 'BIRD SUPPLIER';

    // Resolve source details without nested ternary expressions.
    const currentSourceType = String(
      row.source_type || 'farmer'
    ).toLowerCase();

    let sourceName = dc.farmer_name || '-';
    let sourcePhone = dc.farmer_number || '-';

    if (!dc.farmer_name) {
      if (currentSourceType === 'broker') {
        sourceName = row.broker_name || '-';
        sourcePhone =
          row.broker_number || row.broker_mobile || '-';
      } else if (currentSourceType === 'driver') {
        sourceName = row.source_driver_name || '-';
        sourcePhone = row.source_driver_mobile || '-';
      }
    }

    const location =
      dc.farm_location ||
      row.farm_location ||
      row.farmer_location ||
      '-';

    // One cage per row with replacement and removal information.
    const cageTableRows = cages
      .map((cage) => {
        const replacementCount = Number(cage.replacement_count || 0);
        const weakBirds = Number(cage.weak_birds_removed || 0);
        const mortalityBirds = Number(cage.mortality_birds_removed || 0);

        return `
          <tr>
            <td class="cage-no">${escapeHtml(cage.cage_number)}</td>
            <td class="num">${formatNumber(cage.total_birds)}</td>
            <td class="num">${formatNumber(cage.total_weight)}</td>
            <td class="num replacement">
              ${replacementCount > 0 ? `+${formatNumber(replacementCount)}` : '-'}
            </td>
            <td class="num">${formatNumber(weakBirds)}</td>
            <td class="num">${formatNumber(mortalityBirds)}</td>
          </tr>
        `;
      })
      .join('');

    if (dcWindow.closed) return;

    dcWindow.document.open();

    dcWindow.document.write(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Bird Challan - Trip #${escapeHtml(tripId)}</title>

          <style>
            * { box-sizing: border-box; }

            body {
              margin: 0;
              background: #e9e9e9;
              color: #111;
              font-family: Arial, Helvetica, sans-serif;
              font-size: 12px;
            }

            .sheet {
              width: 100%;
              max-width: 1100px;
              margin: 18px auto;
              background: #fff;
              padding: 22px 26px;
              border: 1px solid #ccc;
            }

            .topline {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              gap: 12px;
              border-bottom: 2px solid #222;
              padding-bottom: 10px;
            }

            .copy {
              font-size: 10px;
              font-weight: bold;
              border: 1px solid #555;
              padding: 4px 7px;
              text-transform: uppercase;
            }

            .brand { text-align: center; flex: 1; }
            .brand h1 {
              font-size: 24px;
              margin: 0 0 4px;
              letter-spacing: .4px;
              text-transform: uppercase;
            }
            .brand h2 {
              font-size: 16px;
              margin: 0 0 5px;
              text-transform: uppercase;
            }
            .brand p { margin: 2px 0; font-size: 10px; }

            .challan-no {
              min-width: 130px;
              border: 1px solid #555;
              padding: 8px;
              line-height: 1.8;
            }

            .challan-no strong { font-size: 13px; }

            .doc-title {
              text-align: center;
              font-weight: bold;
              font-size: 15px;
              letter-spacing: .8px;
              margin: 12px 0;
              background: #eee;
              border: 1px solid #aaa;
              padding: 7px;
              text-transform: uppercase;
            }

            .meta {
              display: grid;
              grid-template-columns: 1.5fr 1fr;
              gap: 12px;
              margin-bottom: 10px;
            }

            .meta-table { width: 100%; border-collapse: collapse; }

            .meta-table td {
              border: 1px solid #777;
              padding: 5px 7px;
              vertical-align: top;
            }

            .meta-table td:first-child {
              width: 42%;
              font-weight: bold;
              background: #f7f7f7;
            }

            .section-title {
              font-size: 11px;
              font-weight: bold;
              text-transform: uppercase;
              margin: 10px 0 4px;
            }

            .cage-table {
              width: 100%;
              border-collapse: collapse;
              table-layout: fixed;
            }

            .cage-table th,
            .cage-table td {
              border: 1px solid #555;
              padding: 7px 5px;
              height: 26px;
            }

            .cage-table th {
              background: #eee;
              text-align: center;
              font-size: 10px;
            }

            .cage-table td { font-size: 11px; }

            .cage-table .cage-no {
              text-align: center;
              font-weight: 800;
              background: #f1f1f1;
              font-size: 12px;
              width: 10%;
            }

            .cage-table .num {
              text-align: right;
              font-variant-numeric: tabular-nums;
            }

            .replacement {
              color: #16803c;
              font-weight: bold;
            }

            .totals {
              display: grid;
              grid-template-columns: 1.15fr 1fr;
              gap: 14px;
              margin-top: 12px;
            }

            .totals-table { width: 100%; border-collapse: collapse; }

            .totals-table td {
              border: 1px solid #777;
              padding: 7px;
            }

            .totals-table td:first-child {
              font-weight: bold;
              background: #f7f7f7;
              width: 55%;
            }

            .grand-total { font-size: 15px; font-weight: bold; }

            .signatures {
              display: grid;
              grid-template-columns: repeat(3, 1fr);
              gap: 14px;
              margin-top: 24px;
            }

            .signature {
              border-top: 1px solid #555;
              padding-top: 6px;
              text-align: center;
              min-height: 36px;
              font-weight: bold;
              font-size: 10px;
            }

            .actions {
              display: flex;
              justify-content: center;
              gap: 10px;
              margin: 0 auto 16px;
            }

            .actions button {
              padding: 10px 16px;
              border: 0;
              border-radius: 4px;
              font-weight: bold;
              cursor: pointer;
            }

            .print { background: #111; color: #fff; }
            .close { background: #ddd; color: #111; }
            .small { font-size: 10px; color: #444; }
            .nowrap { white-space: nowrap; }

            @media(max-width: 700px) {
              .sheet { margin: 0; padding: 12px; }
              .brand h1 { font-size: 17px; }
              .brand h2 { font-size: 13px; }
              .challan-no { min-width: 95px; }
              .meta { grid-template-columns: 1fr; }
              .cage-table th,
              .cage-table td {
                padding: 4px 2px;
                font-size: 9px;
              }
              .totals { grid-template-columns: 1fr; }
            }

            @media print {
              body { background: #fff; font-size: 10px; }
              .sheet {
                max-width: none;
                width: 100%;
                margin: 0;
                padding: 8mm;
                border: 0;
              }
              .actions { display: none; }
              .doc-title,
              .cage-table th,
              .meta-table td:first-child,
              .totals-table td:first-child {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              tr { break-inside: avoid; }
              .sheet { break-after: avoid; }
            }
          </style>
        </head>

        <body>
          <div class="actions">
            <button class="print" onclick="window.print()">
              Print / Save as PDF
            </button>
            <button class="close" onclick="window.close()">Close</button>
          </div>

          <main class="sheet">
            <div class="topline">
              <div class="copy">Office Copy</div>

              <div class="brand">
                <h1>${escapeHtml(companyName)}</h1>
                <h2>Bird Delivery Challan</h2>
                <p>Trip and cage-wise bird details</p>
              </div>

              <div class="challan-no">
                Challan No.<br/>
                <strong>${escapeHtml(tripId)}</strong><br/>
                Status: ${escapeHtml(dc.status || row.status || 'CLOSED')}
              </div>
            </div>

            <div class="doc-title">
              Bird Dispatch / Ready Bird Challan
            </div>

            <div class="meta">
              <table class="meta-table">
                <tr>
                  <td>Trader / Supplier</td>
                  <td>${escapeHtml(dc.trader_name || companyName)}</td>
                </tr>
                <tr>
                  <td>Trader Contact</td>
                  <td>${escapeHtml(dc.trader_number || '-')}</td>
                </tr>
                <tr>
                  <td>Farmer / Source</td>
                  <td>${escapeHtml(sourceName)}</td>
                </tr>
                <tr>
                  <td>Farmer Contact</td>
                  <td>${escapeHtml(sourcePhone)}</td>
                </tr>
                <tr>
                  <td>Farm Location</td>
                  <td>${escapeHtml(location)}</td>
                </tr>
              </table>

              <table class="meta-table">
                <tr>
                  <td>Trip No.</td>
                  <td>${escapeHtml(tripId)}</td>
                </tr>
                <tr>
                  <td>Date</td>
                  <td>${escapeHtml(date)}</td>
                </tr>
                <tr>
                  <td>Trip Time</td>
                  <td>${escapeHtml(time)}</td>
                </tr>
                <tr>
                  <td>Driver Name</td>
                  <td>${escapeHtml(dc.driver_name || row.driver_name || '-')}</td>
                </tr>
                <tr>
                  <td>Driver Contact</td>
                  <td>${escapeHtml(dc.driver_number || row.driver_mobile || '-')}</td>
                </tr>
              </table>
            </div>

            <div class="section-title">
              Cage-wise Bird and Weight Details
            </div>

            <table class="cage-table">
              <thead>
                <tr>
                  <th>Cage</th>
                  <th>Birds</th>
                  <th>Weight (kg)</th>
                  <th>Replacement</th>
                  <th>Weak Removed</th>
                  <th>Mortality</th>
                </tr>
              </thead>

              <tbody>
                ${
                  cageTableRows ||
                  '<tr><td colspan="6" style="text-align:center">No cage records found for this trip.</td></tr>'
                }
              </tbody>
            </table>

            <div class="totals">
              <table class="totals-table">
                <tr>
                  <td>Total Cages</td>
                  <td>${formatNumber(totalCages)}</td>
                </tr>
                <tr>
                  <td>Total Birds</td>
                  <td>${formatNumber(totalBirds)}</td>
                </tr>
                <tr>
                  <td>Total Weight (kg)</td>
                  <td class="grand-total">${formatNumber(totalWeight)}</td>
                </tr>
                <tr>
                  <td>Cage X Birds</td>
                  <td>${formatNumber(cageXCount)}</td>
                </tr>
                <tr>
                  <td>Total Weak Birds Removed</td>
                  <td>${formatNumber(totalWeakBirdsRemoved)}</td>
                </tr>
                <tr>
                  <td>Total Mortality Birds</td>
                  <td>${formatNumber(totalMortalityBirdsRemoved)}</td>
                </tr>
                <tr>
                  <td>Purchase Rate per kg (₹)</td>
                  <td>${formatNumber(purchaseRatePerKg)}</td>
                </tr>
                <tr>
                  <td>Total Purchase Cost (₹)</td>
                  <td class="grand-total">${formatNumber(totalPurchaseCost)}</td>
                </tr>
                <tr>
                  <td>Average Weight / Bird (kg)</td>
                  <td>
                    ${totalBirds > 0 ? formatNumber(totalWeight / totalBirds) : '-'}
                  </td>
                </tr>
              </table>

              <table class="totals-table">
                <tr>
                  <td>Source Type</td>
                  <td>${escapeHtml(currentSourceType.toUpperCase())}</td>
                </tr>
                <tr>
                  <td>Farm / Dispatch Location</td>
                  <td>${escapeHtml(location)}</td>
                </tr>
                <tr>
                  <td>Generated On</td>
                  <td>${escapeHtml(new Date().toLocaleString('en-IN'))}</td>
                </tr>
              </table>
            </div>

            <div class="signatures">
              <div class="signature">Trader / Supplier Signature</div>
              <div class="signature">Driver / Lifter Signature</div>
              <div class="signature">Farmer / Receiver Signature</div>
            </div>

            <p class="small">
              Generated from Mr Chicken X · Trip #${escapeHtml(tripId)}
            </p>
          </main>
        </body>
      </html>
    `);

    dcWindow.document.close();
  } catch (error) {
    console.error('Failed to load Delivery Challan:', error);

    if (!dcWindow.closed) {
      dcWindow.document.open();
      dcWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8"/>
            <title>Delivery Challan Error</title>
          </head>
          <body style="background:#080808;color:#fff;font-family:Arial;padding:32px">
            <h2>Unable to load Delivery Challan</h2>
            <p>${escapeHtml(error.message || 'Please try again.')}</p>
            <button onclick="window.close()">Close</button>
          </body>
        </html>
      `);
      dcWindow.document.close();
    }
  }
};


  const renderSource = () => {
    if (isBrokerTrip) {
      return (
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon="eva:people-fill" width={16} />
          <Typography variant="body2">
            <strong>Source: Broker</strong> — {row.broker_name || '-'}
            {' '}({row.broker_number || row.broker_mobile || '-'})
          </Typography>
        </Stack>
      );
    }

    if (isDriverTrip) {
      return (
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon="eva:car-fill" width={16} />
          <Typography variant="body2">
            <strong>Source: Driver</strong> — {row.source_driver_name || '-'}
            {' '}({row.source_driver_mobile || '-'})
          </Typography>
        </Stack>
      );
    }

    return (
      <Stack direction="row" spacing={1} alignItems="center">
        <Iconify icon="eva:home-fill" width={16} />
        <Typography variant="body2">
          <strong>Source: Farmer</strong> — {row.farmer_name || '-'}
          {' '}({row.farmer_mobile || '-'})
        </Typography>
      </Stack>
    );
  };

  return (
    <Card sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        {/* HEADER */}
        <Stack direction="row" justifyContent="space-between">
          <Stack spacing={0.3}>
            <Typography variant="subtitle1">
              Trip #{row.id}
            </Typography>

            <Typography variant="caption" color="text.secondary">
              {row.trip_date
                ? new Date(row.trip_date).toLocaleDateString('en-IN')
                : '-'}{' '}
              | {row.trip_time || '-'}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <Label variant="soft" color={statusColor(row.status)}>
              {row.status}
            </Label>

            <IconButton onClick={handleOpenMenu}>
              <Iconify icon="eva:more-vertical-fill" />
            </IconButton>
          </Stack>
        </Stack>

        {/* SOURCE */}
        {renderSource()}

        {/* FARMER */}
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon="eva:home-fill" width={16} />
          <Typography variant="body2">
            <strong>Farmer:</strong> {row.farmer_name || '-'}
            {' '}({row.farmer_mobile || '-'})
          </Typography>
        </Stack>

        {/* DRIVER */}
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon="eva:car-fill" width={16} />
          <Typography variant="body2">
            <strong>Driver:</strong> {row.driver_name || '-'}
            {' '}({row.driver_mobile || '-'})
          </Typography>
        </Stack>

        {/* BROKER */}
        {isBrokerTrip && (
          <Stack direction="row" spacing={1} alignItems="center">
            <Iconify icon="eva:people-fill" width={16} />
            <Typography variant="body2">
              <strong>Broker:</strong> {row.broker_name || '-'}
              {' '}({row.broker_number || row.broker_mobile || '-'})
            </Typography>
          </Stack>
        )}

        {/* LOCATION */}
        {(row.farm_location || row.farmer_location) && (
          <Stack direction="row" spacing={1} alignItems="center">
            <Iconify icon="eva:pin-fill" width={16} />
            <Typography
              variant="body2"
              component={getGoogleMapLink() ? 'a' : 'span'}
              href={getGoogleMapLink() || undefined}
              target={getGoogleMapLink() ? '_blank' : undefined}
              rel={getGoogleMapLink() ? 'noopener noreferrer' : undefined}
              sx={{ textDecoration: 'none' }}
            >
              {row.farm_location || row.farmer_location}
            </Typography>
          </Stack>
        )}

        {/* CONTACT PERSON */}
        {row.contact_name && (
          <Stack direction="row" spacing={1} alignItems="center">
            <Iconify icon="eva:person-fill" width={16} />
            <Typography variant="body2">
              <strong>Contact:</strong> {row.contact_name}
              {' '}({row.contact_phone || '-'})
            </Typography>
          </Stack>
        )}

        {/* BIRDS */}
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon="eva:cube-fill" width={16} />
          <Typography variant="body2">
            <strong>Birds:</strong> {row.total_birds ?? '-'}
          </Typography>
        </Stack>

        {/* APPROX RATE */}
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon="eva:pricetags-fill" width={16} />
          <Typography variant="body2">
            <strong>Approx Rate:</strong> {row.approx_rate ?? '-'}
          </Typography>
        </Stack>

        {/* ACTIONS */}
        {isBrokerTrip && (
          <Button
            size="small"
            variant="contained"
            color="primary"
            startIcon={<Iconify icon="eva:external-link-fill" />}
            onClick={() => onOpenBrokerDialog(row)}
          >
            Open Broker Trip
          </Button>
        )}

        <Button
          size="small"
          variant="outlined"
          color="success"
          startIcon={<Iconify icon="logos:whatsapp-icon" />}
          disabled={row.status === 'CLOSED' || !row.driver_mobile}
          onClick={handleWhatsApp}
        >
          WhatsApp
        </Button>
      </Stack>

      {/* MENU */}
      <Popover
        open={Boolean(openMenu)}
        anchorEl={openMenu}
        onClose={handleCloseMenu}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { width: 180 } }}
      >
        {isBrokerTrip && (
          <MenuItem
            onClick={() => {
              onOpenBrokerDialog(row);
              handleCloseMenu();
            }}
          >
            <Iconify icon="eva:external-link-fill" sx={{ mr: 2 }} />
            Open Broker Trip
          </MenuItem>
        )}

        {String(row.status || '').toUpperCase() === 'CLOSED' && (
          <MenuItem
            onClick={() => {
              handleCloseMenu();
              handleShowDC();
            }}
          >
            <Iconify icon="eva:printer-fill" sx={{ mr: 2 }} />
            Show / Download DC
          </MenuItem>
        )}

        <MenuItem
          onClick={() => {
            onEdit(row);
            handleCloseMenu();
          }}
          disabled={row.status !== 'CREATED'}
        >
          <Iconify icon="eva:edit-fill" sx={{ mr: 2 }} />
          Edit Trip
        </MenuItem>

        {row.status === 'IN_PROGRESS' && (
          <MenuItem
            onClick={() => {
              setOpenDialog(true);
              handleCloseMenu();
            }}
            sx={{ color: 'success.main' }}
          >
            <Iconify icon="eva:checkmark-circle-2-fill" sx={{ mr: 2 }} />
            Close Trip
          </MenuItem>
        )}

        {row.status === 'CREATED' && (
          <MenuItem
            onClick={handleDelete}
            sx={{ color: 'error.main' }}
          >
            <Iconify icon="eva:trash-2-outline" sx={{ mr: 2 }} />
            Delete Trip
          </MenuItem>
        )}
      </Popover>

      {/* CLOSE CONFIRMATION */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)}>
        <DialogTitle>Close Trip</DialogTitle>

        <DialogContent>
          <DialogContentText>
            Are you sure you want to close <strong>Trip #{row.id}</strong>?
          </DialogContentText>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>
            Cancel
          </Button>

          <Button
            color="success"
            variant="contained"
            onClick={handleCloseConfirm}
          >
            Close Trip
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}

// ----------------------------------------------------------------------

TripCard.propTypes = {
  row: PropTypes.object.isRequired,
  onEdit: PropTypes.func.isRequired,
  onCloseTrip: PropTypes.func.isRequired,
  onDeleteTrip: PropTypes.func.isRequired,
  onOpenBrokerDialog: PropTypes.func,
};

TripCard.defaultProps = {
  onOpenBrokerDialog: () => {},
};
