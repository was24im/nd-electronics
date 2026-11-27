import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth, requireApiPermission } from "@/lib/auth";
import { generateCode } from "@/lib/utils";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const [products, services, taxSlabs, invoiceSettings, businessSettings] =
    await Promise.all([
      prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.service.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.taxSetting.findMany({ where: { isActive: true }, orderBy: { rate: "asc" } }),
      prisma.invoiceSetting.findUnique({ where: { id: "default" } }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

  return NextResponse.json({
    products,
    services,
    taxSlabs,
    invoiceSettings,
    businessSettings,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("settings.manage");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (body.kind === "product") {
    const prod = await prisma.product.create({
      data: {
        sku: body.sku || generateCode("NDE-P"),
        name: body.name,
        category: body.category || "Electronics",
        description: body.description || null,
        hsnCode: body.hsnCode || null,
        unit: body.unit || "UNIT",
        price: Number(body.price || 0),
        taxRate: Number(body.taxRate ?? 18),
        stockQty: Number(body.stockQty || 0),
        warrantyMonths: Number(body.warrantyMonths ?? 12),
        isFeatured: body.isFeatured ?? true,
      },
    });
    return NextResponse.json({ product: prod }, { status: 201 });
  }

  if (body.kind === "service") {
    const srv = await prisma.service.create({
      data: {
        code: body.code || generateCode("SRV"),
        name: body.name,
        category: body.category || "Services",
        description: body.description || null,
        sacCode: body.sacCode || null,
        basePrice: Number(body.basePrice || 0),
        taxRate: Number(body.taxRate ?? 18),
        warrantyMonths: Number(body.warrantyMonths ?? 3),
        estimatedTime: body.estimatedTime || null,
        isFeatured: body.isFeatured ?? true,
      },
    });
    return NextResponse.json({ service: srv }, { status: 201 });
  }

  return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
}
