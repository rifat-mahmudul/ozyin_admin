import { apiRequest } from "@/lib/api-client";
import type {
  ApplicationStatus,
  JobApplicationRecord,
  JobPostingRecord,
  JobStatus,
  JobType,
  PaginationMeta,
} from "@/types/api";

export async function fetchAdminJobs(): Promise<JobPostingRecord[]> {
  const res = await apiRequest<{ items: JobPostingRecord[] }>(
    "/careers/admin/jobs",
  );
  return res.data?.items ?? [];
}

export async function createJobPosting(payload: {
  title: string;
  department: string;
  location: string;
  jobType: JobType;
  workplaceType: "ON_SITE" | "REMOTE" | "HYBRID";
  salaryRange?: string | null;
  summary: string;
  responsibilities: string;
  requirements: string;
  status: JobStatus;
  openings: number;
  deadline?: string | null;
}): Promise<JobPostingRecord> {
  const res = await apiRequest<{ job: JobPostingRecord }>(
    "/careers/admin/jobs",
    {
      method: "POST",
      body: payload,
    },
  );
  return res.data!.job;
}

export async function updateJobPosting(
  id: string,
  payload: Partial<{
    title: string;
    department: string;
    location: string;
    jobType: JobType;
    workplaceType: "ON_SITE" | "REMOTE" | "HYBRID";
    salaryRange: string | null;
    summary: string;
    responsibilities: string;
    requirements: string;
    status: JobStatus;
    openings: number;
    deadline: string | null;
  }>,
): Promise<JobPostingRecord> {
  const res = await apiRequest<{ job: JobPostingRecord }>(
    `/careers/admin/jobs/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.job;
}

export async function deleteJobPosting(id: string): Promise<void> {
  await apiRequest(`/careers/admin/jobs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function fetchAdminApplications(params?: {
  page?: number;
  limit?: number;
  jobId?: string;
  status?: ApplicationStatus;
  search?: string;
}): Promise<{ items: JobApplicationRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.jobId) qs.set("jobId", params.jobId);
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const queryStr = qs.toString();

  const res = await apiRequest<{ items: JobApplicationRecord[] }>(
    `/careers/admin/applications${queryStr ? `?${queryStr}` : ""}`,
  );
  return {
    items: res.data?.items ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function updateApplicationStatus(
  id: string,
  payload: { status: ApplicationStatus; adminNotes?: string | null },
): Promise<JobApplicationRecord> {
  const res = await apiRequest<{ application: JobApplicationRecord }>(
    `/careers/admin/applications/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.application;
}
