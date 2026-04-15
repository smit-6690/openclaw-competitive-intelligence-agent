import Link from "next/link";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

async function submitJob(formData: FormData) {
  "use server";
  const companyName = String(formData.get("companyName") ?? "");
  const regionValue = String(formData.get("region") ?? "");
  const region = regionValue.trim().length > 0 ? regionValue : undefined;

  await fetch(`${API_BASE}/api/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ companyName, region })
  });
}

async function getJobs() {
  const response = await fetch(`${API_BASE}/api/jobs`, { cache: "no-store" });
  if (!response.ok) {
    return [];
  }
  const body = (await response.json()) as {
    jobs: Array<{ id: string; companyName: string; status: string; createdAt: string }>;
  };
  return body.jobs;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleString();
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
  return "pending";
}

export default async function HomePage() {
  const jobs = await getJobs();
  const completedJobs = jobs.filter((job) => job.status === "COMPLETED").length;
  const runningJobs = jobs.filter((job) => job.status === "RUNNING").length;

  return (
    <section className="section-grid">
      <header className="hero">
        <h1 className="hero-title">OpenClaw Competitive Intelligence Studio</h1>
        <p className="hero-subtitle">
          Turn market signals into sharp strategy briefs. Launch a run, monitor workflow progress, and review polished reports in markdown and JSON.
        </p>
        <div className="kpi-row">
          <div className="kpi">
            <div className="kpi-label">Recent Runs</div>
            <div className="kpi-value">{jobs.length}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">Completed</div>
            <div className="kpi-value">{completedJobs}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">In Progress</div>
            <div className="kpi-value">{runningJobs}</div>
          </div>
        </div>
      </header>

      <div className="section-grid two-col">
        <section className="panel">
          <div className="panel-inner">
            <h2>Start New Intelligence Run</h2>
            <p className="muted">Submit a target company and optional region to generate a full competitive brief.</p>
            <form action={submitJob} className="form-grid">
              <label className="label" htmlFor="companyName">
                Target company
              </label>
              <input id="companyName" className="input" name="companyName" placeholder="e.g., Google" required />

              <label className="label" htmlFor="region">
                Region (optional)
              </label>
              <input id="region" className="input" name="region" placeholder="e.g., North America" />

              <button type="submit" className="btn-primary">
                Start Intelligence Run
              </button>
            </form>
          </div>
        </section>

        <section className="panel">
          <div className="panel-inner">
            <h2>Recent Jobs</h2>
            <p className="muted">Open any run to inspect agent steps, tool calls, and report artifacts.</p>
            <div className="jobs-list">
              {jobs.length === 0 ? (
                <p className="muted">No runs yet. Start your first analysis from the form.</p>
              ) : (
                jobs.map((job) => (
                  <Link className="job-item" key={job.id} href={`/jobs/${job.id}`}>
                    <span className="job-meta">
                      <span className="job-title">{job.companyName}</span>
                      <span className="job-time">{formatDate(job.createdAt)}</span>
                    </span>
                    <span className={`badge ${statusClass(job.status)}`}>{job.status}</span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
