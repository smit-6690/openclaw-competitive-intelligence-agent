const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export async function createJob(companyName: string, region?: string): Promise<{ jobId: string }> {
  const response = await fetch(`${API_BASE}/api/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ companyName, region })
  });
  if (!response.ok) {
    throw new Error("Failed to create job");
  }
  return response.json() as Promise<{ jobId: string }>;
}

export async function listJobs(): Promise<{ jobs: Array<{ id: string; companyName: string; status: string; createdAt: string }> }> {
  const response = await fetch(`${API_BASE}/api/jobs`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to fetch jobs");
  }
  return response.json() as Promise<{ jobs: Array<{ id: string; companyName: string; status: string; createdAt: string }> }>;
}

export async function getJob(id: string): Promise<{ job: any }> {
  const response = await fetch(`${API_BASE}/api/jobs/${id}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to fetch job");
  }
  return response.json() as Promise<{ job: any }>;
}
