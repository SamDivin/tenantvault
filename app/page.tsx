"use client";
import { useEffect, useRef, useState } from "react";
import { Header, Login, Notice, money, useStudio } from "./ui";
const people = [
  { id: "sam", name: "Sam Divin", role: "KIVU OWNER" },
  { id: "ines", name: "Inès Keza", role: "NYUNGWE OWNER" },
  { id: "leo", name: "Léo Mugisha", role: "KIVU STAFF" },
  { id: "amara", name: "Amara Uwase", role: "NYUNGWE STAFF" },
  { id: "eric", name: "Eric Mugisha", role: "VIEWER · BOTH STORES" },
];
export default function Page() {
  const s = useStudio("tenantvault"),
    [identity, setIdentity] = useState<any>(null),
    [data, setData] = useState<any>(null),
    [tenantId, setTenant] = useState(""),
    [tab, setTab] = useState("Store room"),
    [selected, setSelected] = useState("basket"),
    [quantity, setQuantity] = useState("1"),
    [name, setName] = useState(""),
    [price, setPrice] = useState(""),
    [stock, setStock] = useState(""),
    [proof, setProof] = useState<any>(null);
  const pending = useRef<{ signature: string; key: string } | null>(null);
  async function load(id = tenantId) {
    if (id)
      setData(
        await s.api("workspace", undefined, "GET", { "X-Tenant-Id": id }),
      );
  }
  useEffect(() => {
    setData(null);
    setIdentity(null);
    setTenant("");
    pending.current = null;
    if (s.user)
      void s.action(async () => {
        const r = await s.api("tenants");
        setIdentity(r);
        const id = r.tenants[0]?.id ?? "";
        setTenant(id);
        await load(id);
      });
  }, [s.user?.id]);
  const product =
    data?.products.find((p: any) => p.id === selected) ?? data?.products[0];
  useEffect(() => {
    if (product) {
      setName(product.name);
      setPrice(product.price_rwf);
      setStock(String(product.stock));
    }
  }, [
    product?.id,
    product?.revision,
    product?.name,
    product?.price_rwf,
    product?.stock,
    tenantId,
  ]);
  async function order() {
    const body = {
        items: [
          {
            productId: product.id,
            quantity: Number(quantity),
            expectedRevision: product.revision,
          },
        ],
      },
      signature = JSON.stringify({ tenantId, body });
    if (pending.current?.signature !== signature)
      pending.current = { signature, key: crypto.randomUUID() };
    const r = await s.api(
      "orders",
      { ...body, key: pending.current!.key },
      "POST",
      { "X-Tenant-Id": tenantId },
    );
    pending.current = null;
    await load();
    s.setMessage(
      "Order recorded: " +
        r.totalRwf +
        " RWF. Only this tenant’s inventory changed.",
    );
  }
  async function probe() {
    const target = tenantId === "kivu" ? "nyungwe" : "kivu",
      response = await fetch("/apps/tenantvault/api/workspace", {
        headers: { "X-Tenant-Id": target },
      }),
      body = await response.json();
    setProof({
      target,
      status: response.status,
      code: response.ok ? "AUTHORIZED_MEMBERSHIP" : body.error,
      returnedProducts: response.ok ? body.products.length : 0,
    });
  }
  return (
    <div className="shell">
      <Header
        name="tenant / vault"
        caption="One platform. Separate worlds."
        user={s.user}
        tabs={["Store room", "Orders", "Isolation proof"]}
        tab={tab}
        setTab={setTab}
        logout={() => void s.logout()}
      />
      <Notice message={s.message} dismiss={() => s.setMessage("")} />
      {!s.user ? (
        <Login
          title="Your store. Your boundary."
          subtitle="A multi-store commerce demo with actual PostgreSQL row-level security, not just a missing-filter promise."
          people={people}
          onLogin={s.login}
          busy={s.busy}
        />
      ) : data ? (
        <>
          <section className="hero">
            <div>
              <span className="eyebrow">
                MULTI-TENANT COMMERCE / {data.tenant.name.toUpperCase()}
              </span>
              <h1>
                Shared infrastructure.
                <br />
                <em>Separate by design.</em>
              </h1>
            </div>
            <div className="hero-copy">
              <span className="pill">
                ● FORCE RLS · RESTRICTED ROLE VERIFIED
              </span>
              <p>
                One platform can hold many stores. Your products, orders and
                evidence still belong to your own.
              </p>
              <small>{data.security.mode}</small>
            </div>
          </section>
          <div className="stats">
            <div className="stat">
              <span className="eyebrow">PRODUCTS IN THIS TENANT</span>
              <strong>{String(data.products.length).padStart(2, "0")}</strong>
              <small>Even an omitted SQL WHERE clause stays scoped.</small>
            </div>
            <div className="stat">
              <span className="eyebrow">RECORDED STORE ORDERS</span>
              <strong>
                {String(data.orders.length).padStart(2, "0")}{" "}
                <span className="stat-symbol">↗</span>
              </strong>
              <small>Latest 60 immutable order headers.</small>
            </div>
            <div className="stat">
              <span className="eyebrow">CATALOG REVISION / CACHE</span>
              <strong>
