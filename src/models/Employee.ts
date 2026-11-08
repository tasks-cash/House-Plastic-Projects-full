import {
  EMPLOYEE_ROLES,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  SALARY_TYPES,
  type EmployeeRole,
  type EmployeeStatus,
  type EmploymentType,
  type SalaryType,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IEmployee extends Document {
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  jobTitle: string;
  role: EmployeeRole;
  status: EmployeeStatus;
  employmentType: EmploymentType;
  startDate?: Date;
  salaryType: SalaryType;
  salaryAmount: number;
  assignedGreenhouse?: string;
  responsibilities: string;
  notes: string;
  userId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    username: { type: String, trim: true },
    phone: { type: String, trim: true },
    jobTitle: { type: String, trim: true, default: "" },
    role: { type: String, enum: EMPLOYEE_ROLES, required: true },
    status: { type: String, enum: EMPLOYEE_STATUSES, default: "active" },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: "full_time" },
    startDate: { type: Date },
    salaryType: { type: String, enum: SALARY_TYPES, default: "monthly" },
    salaryAmount: { type: Number, default: 0, min: 0 },
    // Plain string (not enum) so historical records never need invented values.
    assignedGreenhouse: { type: String, trim: true },
    responsibilities: { type: String, default: "" },
    notes: { type: String, default: "" },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

EmployeeSchema.index({ name: 1 });
EmployeeSchema.index({ status: 1 });
EmployeeSchema.index({ email: 1 }, { sparse: true });
EmployeeSchema.index({ username: 1 }, { sparse: true });
EmployeeSchema.index({ phone: 1 }, { sparse: true });

const Employee: Model<IEmployee> =
  mongoose.models.Employee ?? mongoose.model<IEmployee>("Employee", EmployeeSchema);

export default Employee;
