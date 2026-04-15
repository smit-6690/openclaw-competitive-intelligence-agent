import { AutoRefresh } from "./auto-refresh";

interface JobDetailPageProps {
  params: Promise<{ id: string }>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

async function getJob(id: string) {
  const response = await fetch(`${API_BASE}/api/jobs/${id}`, { cache: "no-store" });
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as {
    job: {
      id: string;
      companyName: string;
      status: string;
      reportMd?: string;
      reportJson?: object;
      steps: Array<{ id: string; stepName: string; status: string; updatedAt: string }>;
      toolCalls: Array<{ id: string; stepName: string; toolName: string; provider: string; status: string }>;
    };
  };
}

function statusClass(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "completed") {
    return "completed";
  }
  if (normalized === "running") {
    return "running";
  }
  if (normalized === "failed") {
    return "failed";
  }
  if (normalized === "needs_review") {
    return "needs_review";
  }
  return "pending";
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const resolvedParams = await params;
  const payload = await getJob(resolvedParams.id);

  if (!payload) {
    return <p>Job not found.</p>;
  }

  const { job } = payload;

  return (
    <section className="section-grid">
      <div className="panel">
        <div className="panel-inner detail-header">
          <div>
            <h1 className="hero-title" style={{ fontSize: "1.7rem" }}>
              {job.companyName}
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              Run ID: {job.id}
            </p>
            <AutoRefresh status={job.status} />
          </div>
          <span className={`badge ${statusClass(job.status)}`}>{job.status}</span>
        </div>
      </div>

      <div className="section-grid two-col">
        <section className="panel">
          <div className="panel-inner">
            <h2>Agent Steps</h2>
            <ul className="simple-list">
              {job.steps.map((step) => (
                <li key={step.id}>
                  <strong>{step.stepName}</strong> - <span className="muted">{step.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel">
          <div className="panel-inner">
            <h2>Tool Calls</h2>
            <ul className="simple-list">
              {job.toolCalls.map((call) => (
                <li key={call.id}>
                  <strong>{call.stepName}</strong>: {call.toolName} ({call.provider}) -{" "}
                  <span className="muted">{call.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-inner">
          <div className="title-row">
            <h2>Markdown Report</h2>
            <a className="btn-secondary" href={`${API_BASE}/api/jobs/${job.id}/report.md`} target="_blank" rel="noreferrer">
              Download .md
            </a>
          </div>
          <pre className="mono-block">{job.reportMd ?? "Report not generated yet."}</pre>
        </div>
      </section>

      <section className="panel">
        <div className="panel-inner">
          <div className="title-row">
            <h2>JSON Report</h2>
            <a className="btn-secondary" href={`${API_BASE}/api/jobs/${job.id}/report.json`} target="_blank" rel="noreferrer">
              Download .json
            </a>
          </div>
          <pre className="mono-block">{JSON.stringify(job.reportJson ?? {}, null, 2)}</pre>
        </div>
      </section>
    </section>
  );
}
