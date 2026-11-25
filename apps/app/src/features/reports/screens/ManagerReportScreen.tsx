import type { EngagementCounts, EngagementUnit } from '@trocas/contract';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import {
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  Text,
} from '@/components/ui';
import { useMe } from '@/features/session';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { messageForError, strings } from '@/i18n';
import { toCsv } from '../csv';
import { saveCsv } from '../download';
import { useEngagementReport } from '../hooks/use-engagement-report';
import { addMonths, formatMonth, lastMonths, periodProblem, type Period } from '../period';

const PRESETS = [
  { months: 3, label: strings.reports.presets.three },
  { months: 6, label: strings.reports.presets.six },
  { months: 12, label: strings.reports.presets.twelve },
] as const;

function participated(counts: EngagementCounts): boolean {
  return counts.listingsPublished + counts.exchangesCompleted + counts.reviewsGiven > 0;
}

/** One month, with a step back and a step forward. */
function MonthStepper(props: {
  readonly label: string;
  readonly month: string;
  readonly onChange: (month: string) => void;
}) {
  const shown = formatMonth(props.month);
  return (
    <Stack gap="xs">
      <Text variant="caption" tone="textMuted">
        {props.label}
      </Text>
      <Stack direction="row" gap="xs" align="center">
        <Button
          label="‹"
          variant="secondary"
          accessibilityLabel={strings.reports.previousMonth(shown)}
          onPress={() => props.onChange(addMonths(props.month, -1))}
        />
        <Text variant="subtitle" style={{ minWidth: 88, textAlign: 'center' }}>
          {shown}
        </Text>
        <Button
          label="›"
          variant="secondary"
          accessibilityLabel={strings.reports.nextMonth(shown)}
          onPress={() => props.onChange(addMonths(props.month, 1))}
        />
      </Stack>
    </Stack>
  );
}

/** Three numbers side by side, each with its label — never a number on its own. */
function Counts({ counts }: { readonly counts: EngagementCounts }) {
  const cells = [
    { label: strings.reports.listings, value: counts.listingsPublished },
    { label: strings.reports.exchanges, value: counts.exchangesCompleted },
    { label: strings.reports.reviews, value: counts.reviewsGiven },
  ];
  return (
    <Stack direction="row" gap="lg" wrap>
      {cells.map((cell) => (
        <Stack key={cell.label} gap="none">
          <Text variant="title">{String(cell.value)}</Text>
          <Text variant="caption" tone="textMuted">
            {cell.label}
          </Text>
        </Stack>
      ))}
    </Stack>
  );
}

function UnitRow({ unit }: { readonly unit: EngagementUnit }) {
  const { totals } = unit;
  return (
    <Card
      accessible
      accessibilityLabel={strings.reports.unitSummary(
        unit.unit,
        totals.listingsPublished,
        totals.exchangesCompleted,
        totals.reviewsGiven,
      )}
    >
      <Stack direction="row" gap="sm" align="center" wrap>
        <Text variant="subtitle">{strings.reports.unitLabel(unit.unit, unit.location)}</Text>
        {participated(totals) ? null : (
          <Badge label={strings.reports.noParticipation} tone="neutral" />
        )}
      </Stack>
      <Counts counts={totals} />
    </Card>
  );
}

/**
 * The engagement report (F15, T-H01): the condominium's totals for a period, then each unit's, with
 * the units that did not take part marked. The CSV carries the month-by-month detail.
 *
 * Changing the period only asks the server once the period is valid, since each request is an audited
 * report.
 */
export function ManagerReportScreen() {
  const me = useMe();
  const { atLeast } = useBreakpoint();
  const wide = atLeast('expanded');
  const [period, setPeriod] = useState<Period>(() => lastMonths(6));
  const [saved, setSaved] = useState(false);
  const problem = periodProblem(period);
  const report = useEngagementReport(period, problem === null && me.data?.role === 'manager');

  if (me.isSuccess && me.data.role !== 'manager') {
    return (
      <Screen header={<BackHeader title={strings.reports.title} />}>
        <Banner tone="warning" title={strings.panel.notAnAdmin} />
      </Screen>
    );
  }

  const change = (next: Period) => {
    setSaved(false);
    setPeriod(next);
  };

  const units = report.data?.items ?? [];
  const totals = units.reduce<EngagementCounts>(
    (sum, unit) => ({
      listingsPublished: sum.listingsPublished + unit.totals.listingsPublished,
      exchangesCompleted: sum.exchangesCompleted + unit.totals.exchangesCompleted,
      reviewsGiven: sum.reviewsGiven + unit.totals.reviewsGiven,
    }),
    { listingsPublished: 0, exchangesCompleted: 0, reviewsGiven: 0 },
  );
  const active = units.filter((unit) => participated(unit.totals)).length;

  const download = async () => {
    if (report.data === undefined) return;
    await saveCsv(strings.reports.fileName(report.data.from, report.data.to), toCsv(report.data));
    setSaved(true);
  };

  return (
    <Screen header={<BackHeader title={strings.reports.title} wide />} wide>
      <Text tone="textMuted">{strings.reports.intro}</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Stack direction="row" gap="sm">
          {PRESETS.map((preset) => {
            const presetPeriod = lastMonths(preset.months);
            return (
              <Chip
                key={preset.months}
                label={preset.label}
                selected={presetPeriod.from === period.from && presetPeriod.to === period.to}
                onPress={() => change(presetPeriod)}
              />
            );
          })}
        </Stack>
      </ScrollView>

      <Stack direction={wide ? 'row' : 'column'} gap="lg">
        <MonthStepper
          label={strings.reports.from}
          month={period.from}
          onChange={(from) => change({ ...period, from })}
        />
        <MonthStepper
          label={strings.reports.to}
          month={period.to}
          onChange={(to) => change({ ...period, to })}
        />
      </Stack>

      {problem === null ? null : <Banner tone="warning" title={problem} />}

      {problem === null && report.isPending ? <LoadingState /> : null}
      {report.isError ? (
        <ErrorState message={messageForError(report.error)} onRetry={() => void report.refetch()} />
      ) : null}

      {problem === null && report.isSuccess ? (
        <>
          <Card variant="muted">
            <Text variant="subtitle">{strings.reports.totalsTitle}</Text>
            <Counts counts={totals} />
            <Text variant="caption" tone="textMuted">
              {strings.reports.participating(active, units.length)}
            </Text>
          </Card>

          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 8 }}>
            <Button
              label={strings.reports.download}
              fullWidth={!wide}
              onPress={() => void download()}
            />
          </View>
          {saved ? (
            <Text variant="caption" tone="success" accessibilityLiveRegion="polite">
              {strings.reports.downloaded}
            </Text>
          ) : null}

          <Stack gap="xs">
            <Text variant="title">{strings.reports.unitsTitle}</Text>
            <Text variant="caption" tone="textMuted">
              {strings.reports.unitsHint}
            </Text>
          </Stack>
          {units.length === 0 ? <EmptyState title={strings.reports.noParticipation} /> : null}
          {units.map((unit) => (
            <UnitRow key={unit.id} unit={unit} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
