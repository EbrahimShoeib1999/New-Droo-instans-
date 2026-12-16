import type { ApiResponse } from "@/types/api.types";
import type {
  AcademicYear,
  Attendance,
  Grade,
  Guardian,
  Section,
  Student,
  Subject,
  Term,
} from "../types/school.types";

function entityService<E>() {
  return {
    async list(_companyId: string): Promise<ApiResponse<E[]>> {
      return { data: [], message: "" };
    },
    async create(_companyId: string, _data: unknown): Promise<ApiResponse<E>> {
      return { data: {} as E, message: "" };
    },
    async update(
      _companyId: string,
      _id: string,
      _data: unknown,
    ): Promise<ApiResponse<E>> {
      return { data: {} as E, message: "" };
    },
    async remove(_companyId: string, _id: string): Promise<ApiResponse<null>> {
      return { data: null, message: "" };
    },
  };
}

export const AcademicYearService = entityService<AcademicYear>();
export const TermService = entityService<Term>();
export const GradeService = entityService<Grade>();
export const SectionService = entityService<Section>();
export const SubjectService = entityService<Subject>();
export const GuardianService = entityService<Guardian>();
export const StudentService = entityService<Student>();

export const AttendanceService = {
  async listBySectionDate(
    _companyId: string,
    _sectionId: string,
    _date: string,
  ): Promise<ApiResponse<Attendance[]>> {
    return { data: [], message: "" };
  },
  async mark(
    _companyId: string,
    _input: { recordedBy?: string; [key: string]: unknown },
  ): Promise<ApiResponse<Attendance[]>> {
    return { data: [], message: "" };
  },
};
