"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Check,
  Clock3,
  FlaskConical,
  Lock,
  MapPin,
  UserRound,
} from "lucide-react";

import WorkflowSteps from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataRow,
  Notice,
  PageHeader,
  Panel,
  cx,
} from "@/app/components/ui";
import { OPERATOR } from "@/lib/config";

type TestMetadata = {
  caseId: string;
  testKit: string;
  reagent: string;
  profileId: string;
  profileVersion: string;
  operatorId: string;
  startedAt: string;
};

const REAGENT_PROFILES = [
  {
    value: "marquis",
    label: "Marquis Reagent",
    profileId: "MARQUIS",
    version: "1.0",
  },
  {
    value: "cobalt-thiocyanate",
    label: "Cobalt Thiocyanate (Scott Test)",
    profileId: "SCOTT",
    version: "1.0",
  },
  {
    value: "duquenois-levine",
    label: "Duquenois-Levine Test",
    profileId: "DUQUENOIS_LEVINE",
    version: "1.0",
  },
  {
    value: "ehrlich",
    label: "Ehrlich's Reagent",
    profileId: "EHRLICH",
    version: "1.0",
  },
];

export default function NewTest() {
  const router = useRouter();

  const [caseId, setCaseId] = useState("");

  const [reagent, setReagent] = useState("");

  const [error, setError] = useState("");

  const operatorId = OPERATOR.id;

  const selectedProfile = REAGENT_PROFILES.find(
    (profile) => profile.value === reagent
  );

  const handleContinue = () => {
    setError("");

    /*
     * Validate required fields
     */
    if (!reagent) {
      setError("Please select a test reagent before continuing.");
      return;
    }

    if (!caseId.trim()) {
      setError("Please enter a Case / Reference ID.");
      return;
    }

    /*
     * Find the selected validated profile.
     */
    if (!selectedProfile) {
      setError("Unable to load the selected test profile.");
      return;
    }

    /*
     * Create the metadata object that will
     * travel through the entire test workflow.
     */
    const metadata: TestMetadata = {
      caseId: caseId.trim(),

      testKit: "Colorimetric Field Test",

      reagent: selectedProfile.label,

      profileId: selectedProfile.profileId,

      profileVersion: selectedProfile.version,

      operatorId,

      startedAt: new Date().toISOString(),
    };

    /*
     * Store the active test metadata.
     *
     * Capture → Analysis → Record will
     * read this same object.
     */
    sessionStorage.setItem(
      "narcolens_test_metadata",
      JSON.stringify(metadata)
    );

    /*
     * Clear any previous analysis from
     * an older test.
     */
    sessionStorage.removeItem("narcolens_analysis");

    sessionStorage.removeItem("narcolens_captured_image");

    sessionStorage.removeItem("narcolens_test_location");

    /*
     * Continue to image capture.
     */
    router.push("/test/capture");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Field test workflow"
        title="Start a new field test"
        description="Select the test method and record the case reference before capturing the field-test image."
      />

      <WorkflowSteps current={1} />

      {error && <Alert tone="danger" title={error} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <Panel
          className="lg:col-span-8"
          title="Test information"
          description="These details are bound to the image analysis and the signed digital record."
        >
          <form
            className="divide-y divide-line"
            onSubmit={(event) => {
              event.preventDefault();
              handleContinue();
            }}
          >
            {/* Reagent */}
            <fieldset className="p-5">
              <legend className="float-left mb-1 w-full text-[13px] font-medium text-ink">
                Test reagent / method
              </legend>
              <p className="clear-both mb-3 text-xs text-muted">
                The selected method determines which versioned analysis profile
                NarcoLens applies.
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {REAGENT_PROFILES.map((profile) => {
                  const checked = reagent === profile.value;

                  return (
                    <label
                      key={profile.value}
                      className={cx(
                        "relative flex cursor-pointer items-start gap-3 rounded-md border p-3.5 outline-offset-2 transition-[border-color,background-color,box-shadow] duration-150 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-primary",
                        checked
                          ? "border-primary bg-primary-soft/60 shadow-[0_0_0_1px_var(--color-primary)]"
                          : "border-line hover:border-line-strong hover:bg-surface-2"
                      )}
                    >
                      <input
                        type="radio"
                        name="reagent"
                        value={profile.value}
                        checked={checked}
                        onChange={(event) => setReagent(event.target.value)}
                        className="sr-only"
                      />

                      <span
                        className={cx(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors",
                          checked ? "bg-primary text-white" : "bg-surface-2 text-muted"
                        )}
                      >
                        <FlaskConical size={15} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium text-ink">
                          {profile.label}
                        </span>
                        <span className="mt-0.5 block font-mono text-[11px] text-muted">
                          {profile.profileId} · v{profile.version}
                        </span>
                      </span>

                      <span
                        className={cx(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                          checked ? "border-primary bg-primary text-white" : "border-line-strong bg-white"
                        )}
                      >
                        {checked && <Check size={10} strokeWidth={3} />}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Case ID */}
            <div className="p-5">
              <label htmlFor="caseId" className="block text-[13px] font-medium text-ink">
                Case / reference ID
              </label>
              <p className="mb-3 mt-1 text-xs text-muted">
                This identifier will be linked to the final digital test record.
              </p>

              <input
                id="caseId"
                type="text"
                value={caseId}
                onChange={(event) => setCaseId(event.target.value)}
                placeholder="e.g. CASE-2026-00421"
                autoComplete="off"
                className="h-10 w-full rounded-md border border-line bg-white px-3 font-mono text-[13px] text-ink outline-none transition placeholder:font-sans placeholder:text-subtle focus:border-primary focus:ring-3 focus:ring-primary/10"
              />
            </div>

            {/* Automatic fields */}
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <AutoField icon={UserRound} label="Operator ID" value={operatorId} mono />
              <AutoField icon={Clock3} label="Test timestamp" value="Captured automatically" />
              <AutoField icon={MapPin} label="Test location" value="Device GPS at capture" />
            </div>

            {/* Footer */}
            <div className="flex flex-col gap-4 bg-surface-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-md text-[11px] leading-5 text-muted">
                Reagent, profile version, case ID, operator and timestamp are
                carried into the analysis and digital record.
              </p>

              <Button type="submit" variant="primary" size="lg">
                Continue to capture
                <ArrowRight size={15} />
              </Button>
            </div>
          </form>
        </Panel>

        {/* Summary */}
        <div className="space-y-4 lg:col-span-4">
          <Panel title="Record preview" description="Metadata that will be signed" bodyClassName="px-5 py-2">
            <dl className="divide-y divide-line">
              <DataRow
                label="Reagent"
                value={selectedProfile?.label ?? <span className="text-subtle">Not selected</span>}
              />
              <DataRow
                label="Profile"
                mono
                value={
                  selectedProfile ? (
                    `${selectedProfile.profileId} v${selectedProfile.version}`
                  ) : (
                    <span className="font-sans text-subtle">—</span>
                  )
                }
              />
              <DataRow
                label="Case ID"
                mono
                value={caseId.trim() || <span className="font-sans text-subtle">Not entered</span>}
              />
              <DataRow label="Test kit" value="Colorimetric Field Test" />
              <DataRow label="Operator" mono value={operatorId} />
            </dl>
          </Panel>

          <Panel bodyClassName="p-5">
            <ol className="space-y-4">
              <NextStep icon={Camera} title="Capture" text="Photograph the reagent result beside the reference colour card and record GPS." />
              <NextStep icon={FlaskConical} title="Analysis" text="The image is processed against the selected colour profile." />
              <NextStep icon={Lock} title="Record" text="Image hash and record payload are signed (Ed25519) and stored." />
            </ol>
          </Panel>
        </div>
      </div>

      <Notice title="Secure digital record.">
        NarcoLens associates the captured image with the selected test profile,
        operator, timestamp, location and cryptographic record information.
        Results remain presumptive and do not replace confirmatory laboratory
        testing.
      </Notice>
    </div>
  );
}

function AutoField({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <div className="mt-1.5 flex h-9 items-center gap-2 rounded-md border border-dashed border-line-strong bg-surface-2 px-3 text-xs text-ink-2">
        <Icon size={13} className="shrink-0 text-subtle" />
        <span className={cx("truncate", mono && "font-mono")}>{value}</span>
      </div>
    </div>
  );
}

function NextStep({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Camera;
  title: string;
  text: string;
}) {
  return (
    <li className="flex gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line text-muted">
        <Icon size={14} />
      </span>
      <span>
        <span className="block text-xs font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-[17px] text-muted">{text}</span>
      </span>
    </li>
  );
}
