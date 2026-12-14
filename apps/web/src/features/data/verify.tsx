"use client";

import { CopyButton } from "@/shared/ui/copy-button";

import { formatBytes, hashRows, shortHash, verifyCommand, type SourceFacts } from "./provenance";

function Command({ text, label }: { text: string; label: string }) {
  return (
    <div className="cmd">
      <code className="mono">{text}</code>
      <CopyButton value={text} label={label} />
    </div>
  );
}

/**
 * How to check a file yourself: fetch it, hash it, compare with the value the registry pins. It
 * uses the first stored dataset with a hash and an acquire command from the registry, and only the
 * commands and file names the registry or the project's own command line give. The hash on this
 * page is the pinned one; the computed one is yours to make.
 */
export function VerifyStrip({ facts }: { facts: SourceFacts[] }) {
  const pick = facts.find((f) => f.state === "stored" && f.acquireCommand !== null && f.main?.sha256);
  if (!pick || !pick.main?.sha256 || !pick.acquireCommand) return null;
  const { main } = pick;
  const sha = main.sha256!;
  const verify = verifyCommand(pick);
  return (
    <section className="card verify" aria-labelledby="verify-title">
      <div className="panel-head">
        <h2 id="verify-title">Verify it yourself</h2>
      </div>
      <p className="dim">
        The same check the project runs: hash the file, then compare it with the pinned value. The commands run in the LUNARSEYE
        repository, here on <b>{pick.name}</b>.
      </p>
      <ol className="verify-steps">
        <li>
          <h3>
            <span className="step-no">1</span> Fetch the file
          </h3>
          <Command text={pick.acquireCommand} label="the fetch command" />
          <p className="dim small">Downloads it from its NASA source page.</p>
        </li>
        <li>
          <h3>
            <span className="step-no">2</span> Hash it
          </h3>
          <Command text={`shasum -a 256 ${main.name}`} label="the hash command" />
          <p className="dim small">
            Run it where the file is saved. The registry lists {main.name} at {formatBytes(main.bytes)}.
          </p>
        </li>
        <li>
          <h3>
            <span className="step-no">3</span> Compare with the pin
          </h3>
          <p className="pin-label dim small">Pinned in the registry</p>
          <code className="mono pin num-id">
            {hashRows(sha).map((row) => (
              <span key={row}>{row}</span>
            ))}
          </code>
          <p className="dim small">
            The two should match to the last character. The first 8, <span className="mono">{shortHash(sha)}</span>, are the stub on the card.
          </p>
        </li>
        {verify ? (
          <li>
            <h3>
              <span className="step-no">4</span> Or check every file
            </h3>
            <Command text={verify} label="the verify command" />
            <p className="dim small">Re-hashes each file of the dataset against its record.</p>
          </li>
        ) : null}
      </ol>
    </section>
  );
}
