import bcrypt from "bcryptjs";
import { storage } from "./storage";
import { db } from "./db";
import { users, organizations } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function seedDatabase() {
  const existingOrgs = await storage.getAllOrganizations();
  if (existingOrgs.length > 0) return;

  const org1 = await storage.createOrganization({
    name: "Apex HVAC Solutions",
    orgCode: "APEX",
    gstin: "27AABCA1234A1ZA",
    industryType: "HVAC",
    address: "42 MG Road, Andheri East, Mumbai 400069",
    billingEmail: "billing@apexhvac.in",
    timezone: "Asia/Kolkata",
    hourlyRate: "750",
    isActive: true,
  });

  const org2 = await storage.createOrganization({
    name: "TechServe IT",
    orgCode: "TSIT",
    gstin: "29AABCT5678B1ZB",
    industryType: "IT Services",
    address: "15 Whitefield Main Road, Bangalore 560066",
    billingEmail: "accounts@techserve.in",
    timezone: "Asia/Kolkata",
    hourlyRate: "1200",
    isActive: true,
  });

  const hashedPw = await bcrypt.hash("password123", 10);

  await storage.createUser({
    username: "admin",
    password: hashedPw,
    fullName: "Rajesh Sharma",
    email: "rajesh@apexhvac.in",
    phone: "+91 98765 43210",
    role: "org_admin",
    orgId: org1.id,
    isActive: true,
  });

  await storage.createUser({
    username: "dispatcher1",
    password: hashedPw,
    fullName: "Priya Patel",
    email: "priya@apexhvac.in",
    phone: "+91 98765 43211",
    role: "dispatcher",
    orgId: org1.id,
    isActive: true,
  });

  const tech1 = await storage.createUser({
    username: "tech1",
    password: hashedPw,
    fullName: "Arun Kumar",
    email: "arun@apexhvac.in",
    phone: "+91 98765 43212",
    role: "technician",
    orgId: org1.id,
    isActive: true,
  });

  const tech2 = await storage.createUser({
    username: "tech2",
    password: hashedPw,
    fullName: "Vikram Singh",
    email: "vikram@apexhvac.in",
    phone: "+91 98765 43213",
    role: "technician",
    orgId: org1.id,
    isActive: true,
  });

  const client1 = await storage.createClient({
    orgId: org1.id,
    name: "Infosys BPO Tower",
    contactPerson: "Anita Desai",
    email: "facility@infosysbpo.in",
    phone: "+91 22 6789 0123",
    gstin: "27AABCI4567C1ZC",
    address: "Plot 25, MIDC, Hinjewadi, Pune 411057",
    isActive: true,
  });

  const client2 = await storage.createClient({
    orgId: org1.id,
    name: "Taj Hotels - Colaba",
    contactPerson: "Mohammed Ansari",
    email: "engineering@tajhotels.in",
    phone: "+91 22 6543 2100",
    gstin: "27AABCT8901D1ZD",
    address: "Apollo Bunder, Colaba, Mumbai 400001",
    isActive: true,
  });

  const client3 = await storage.createClient({
    orgId: org1.id,
    name: "WeWork BKC",
    contactPerson: "Sneha Joshi",
    email: "ops@wework-bkc.in",
    phone: "+91 22 4567 8901",
    address: "One BKC, G Block, Bandra Kurla Complex, Mumbai 400051",
    isActive: true,
  });

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const tn1 = await storage.getNextTicketSeq("APEX");
  await storage.createTicket({
    ticketNumber: tn1,
    orgId: org1.id,
    clientId: client1.id,
    serviceType: "Repair",
    priority: "P1",
    status: "dispatched",
    description: "Central AC unit on 5th floor not cooling. Temperature reading 32°C despite thermostat set to 22°C. Multiple complaints from employees.",
    scheduledDate: now,
    estimatedDuration: "3",
    assignedTechId: tech1.id,
    assignedBy: null,
    isSelfAssigned: false,
    totalLaborCost: "0",
    totalPartsCost: "0",
    rating: null,
    ratingComment: null,
  });

  const tn2 = await storage.getNextTicketSeq("APEX");
  await storage.createTicket({
    ticketNumber: tn2,
    orgId: org1.id,
    clientId: client2.id,
    serviceType: "Maintenance",
    priority: "P3",
    status: "submitted",
    description: "Quarterly preventive maintenance for all 12 split AC units in the lobby and restaurant area. Include filter cleaning and gas pressure check.",
    scheduledDate: tomorrow,
    estimatedDuration: "6",
    assignedTechId: null,
    assignedBy: null,
    isSelfAssigned: false,
    totalLaborCost: "0",
    totalPartsCost: "0",
    rating: null,
    ratingComment: null,
  });

  const tn3 = await storage.getNextTicketSeq("APEX");
  await storage.createTicket({
    ticketNumber: tn3,
    orgId: org1.id,
    clientId: client3.id,
    serviceType: "Installation",
    priority: "P2",
    status: "work_in_progress",
    description: "Install 4 new Daikin VRV units on the 3rd floor expansion area. Ducting and electrical connections included.",
    scheduledDate: now,
    estimatedDuration: "8",
    assignedTechId: tech2.id,
    assignedBy: null,
    isSelfAssigned: false,
    totalLaborCost: "0",
    totalPartsCost: "0",
    rating: null,
    ratingComment: null,
  });

  const tn4 = await storage.getNextTicketSeq("APEX");
  await storage.createTicket({
    ticketNumber: tn4,
    orgId: org1.id,
    clientId: client1.id,
    serviceType: "Repair",
    priority: "P4",
    status: "completed",
    description: "Replace faulty thermostat sensor in conference room B. Unit intermittently shuts down.",
    scheduledDate: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
    estimatedDuration: "2",
    assignedTechId: tech1.id,
    assignedBy: null,
    isSelfAssigned: false,
    totalLaborCost: "1500",
    totalPartsCost: "800",
    rating: 4,
    ratingComment: "Good service, resolved quickly",
  });

  await storage.createPart({
    orgId: org1.id,
    name: "Compressor - 1.5 Ton",
    sku: "COMP-15T",
    unitCost: "8500",
    quantityInStock: 3,
    reorderThreshold: 2,
    isActive: true,
  });

  await storage.createPart({
    orgId: org1.id,
    name: "Air Filter - Standard",
    sku: "FILT-STD",
    unitCost: "450",
    quantityInStock: 25,
    reorderThreshold: 10,
    isActive: true,
  });

  await storage.createPart({
    orgId: org1.id,
    name: "Thermostat Sensor",
    sku: "THERM-SEN",
    unitCost: "1200",
    quantityInStock: 8,
    reorderThreshold: 3,
    isActive: true,
  });

  await storage.createPart({
    orgId: org1.id,
    name: "Refrigerant R410A (1kg)",
    sku: "REF-R410",
    unitCost: "650",
    quantityInStock: 12,
    reorderThreshold: 5,
    isActive: true,
  });

  await storage.createPart({
    orgId: org1.id,
    name: "Copper Tubing (per meter)",
    sku: "COP-TUB-M",
    unitCost: "320",
    quantityInStock: 50,
    reorderThreshold: 15,
    isActive: true,
  });

  console.log("Database seeded successfully");
}
