"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock3, MapPin, UserRound } from "lucide-react";

import WorkflowSteps from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataRow,
  Notice,
  PageHeader,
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
    <div className="space-y-8">
      <PageHeader
        title="New field test"
        description="Record the test method and case reference. These details are bound to the captured image and to the signed digital record."
      />

      <WorkflowSteps current={1} />

      {error && <Alert tone="danger" title={error} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form sheet */}
        <form
          className="min-w-0 rounded-md border border-line bg-white shadow-card lg:col-span-8"
          onSubmit={(event) => {
            event.preventDefault();
            handleContinue();
          }}
          noValidate
        >
          {/* Method */}
          <fieldset className="px-6 pb-6 pt-5">
            <legend className="float-left w-full text-base font-semibold text-ink">
              Test method
            </legend>
            <p className="clear-both pt-1 text-[13px] leading-5 text-muted">
              The method selects the versioned analysis profile applied to the image.
            </p>

            <div role="radiogroup" className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {REAGENT_PROFILES.map((profile) => {
                const checked = reagent === profile.value;

                return (
                  <label
                    key={profile.value}
                    className={cx(
                      "relative flex cursor-pointer items-start gap-3 rounded-[5px] border bg-white px-4 py-3.5 transition-[border-color,background-color,box-shadow] duration-150",
                      "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary",
                      checked
                        ? "border-primary bg-primary-soft shadow-[inset_0_0_0_1px_var(--color-primary)]"
                        : "border-line-strong hover:border-navy-300 hover:bg-surface-2"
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
                      aria-hidden="true"
                      className={cx(
                        "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        checked ? "border-primary" : "border-line-strong"
                      )}
                    >
                      <span
                        className={cx(
                          "h-2 w-2 rounded-full bg-primary transition-transform duration-150",
                          checked ? "scale-100" : "scale-0"
                        )}
                      />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-5 text-ink">
                        {profile.label}
                      </span>
                      <span className="mt-1 flex items-center gap-2 text-xs text-muted">
                        <span className="font-mono text-[12.5px] text-ink-2">{profile.profileId}</span>
                        <span className="rounded-[3px] border border-line px-1.5 py-px font-medium">
                          Profile v{profile.version}
                        </span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Case reference */}
          <div className="border-t border-line-soft px-6 py-6">
            <label htmlFor="caseId" className="block text-base font-semibold text-ink">
              Case reference
            </label>
            <p id="caseId-help" className="mt-1 text-[13px] leading-5 text-muted">
              Enter the case or reference number this test belongs to.
            </p>

            <input
              id="caseId"
              type="text"
              value={caseId}
              onChange={(event) => setCaseId(event.target.value)}
              placeholder="e.g. CASE-2026-00421"
              autoComplete="off"
              spellCheck={false}
              aria-describedby="caseId-help"
              className="mt-3 h-11 w-full max-w-md rounded-[5px] border border-line-strong bg-white px-3.5 font-mono text-[15px] text-ink outline-none transition placeholder:font-sans placeholder:text-subtle hover:border-navy-300 focus:border-primary focus:ring-3 focus:ring-primary/15"
            />
          </div>

          {/* Automatic */}
          <div className="border-t border-line-soft px-6 py-6">
            <h2 className="text-base font-semibold text-ink">Recorded automatically</h2>
            <dl className="mt-3 grid gap-4 sm:grid-cols-3">
              <AutoField icon={UserRound} label="Operator" value={operatorId} mono />
              <AutoField icon={Clock3} label="Test time" value="Taken at image capture" />
              <AutoField icon={MapPin} label="Location" value="Device GPS, at capture" />
            </dl>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 rounded-b-md border-t border-line bg-surface-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-muted">
              Next: capture the test image and device location.
            </p>
            <Button type="submit" variant="primary" size="lg">
              Continue to capture
              <ArrowRight size={16} />
            </Button>
          </div>
        </form>

        {/* Record preview slip */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="overflow-hidden rounded-md border border-line bg-white shadow-card">
            <div className="h-1 bg-navy-900" />
            <div className="px-5 pb-2 pt-4">
              <p className="text-[15px] font-semibold text-ink">Record preview</p>
              <p className="text-[13px] text-muted">Fields that will be signed with the record</p>
            </div>
            <dl className="divide-y divide-line-soft px-5 pb-2">
              <DataRow
                label="Method"
                value={selectedProfile?.label ?? <Pending>Not selected</Pending>}
              />
              <DataRow
                label="Profile"
                mono
                value={
                  selectedProfile ? (
                    `${selectedProfile.profileId} v${selectedProfile.version}`
                  ) : (
                    <Pending>Not selected</Pending>
                  )
                }
              />
              <DataRow
                label="Case reference"
                mono
                value={caseId.trim() || <Pending>Not entered</Pending>}
              />
              <DataRow label="Test kit" value="Colorimetric Field Test" />
              <DataRow label="Operator" mono value={operatorId} />
            </dl>
          </div>

          <div className="px-1">
            <p className="text-[15px] font-semibold text-ink">After this step</p>
            <ol className="mt-3 space-y-3">
              <NextStep number={2} title="Capture" text="Photograph the result beside the reference card and attach GPS." />
              <NextStep number={3} title="Analysis" text="The image is measured against the selected profile." />
              <NextStep number={4} title="Digital record" text="Image hash and record are signed (Ed25519) and stored." />
            </ol>
          </div>
        </aside>
      </div>

      <Notice title="Secure digital record.">
        NarcoLens binds the captured image to the test profile, operator,
        timestamp, location and cryptographic record data. Results remain
        presumptive and do not replace confirmatory laboratory testing.
      </Notice>
    </div>
  );
}

function Pending({ children }: { children: React.ReactNode }) {
  return <span className="font-sans font-normal text-subtle">{children}</span>;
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
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon size={17} className="mt-0.5 shrink-0 text-subtle" />
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className={cx("mt-0.5 text-sm font-semibold text-ink", mono && "font-mono text-[13px] font-medium")}>
          {value}
        </dd>
      </div>
    </div>
  );
}

function NextStep({
  number,
  title,
  text,
}: {
  number: number;
  title: string;
  text: string;
}) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white text-xs font-bold text-muted">
        {number}
      </span>
      <span>
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-5 text-muted">{text}</span>
      </span>
    </li>
  );
}
