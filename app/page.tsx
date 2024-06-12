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
                v{data.cache.version}{" "}
                <small>{data.cache.hit ? "HIT" : "MISS"}</small>
              </strong>
              <small>{data.cache.mode}</small>
            </div>
          </div>
          <div className="finance-layout">
            <aside>
              <section className="circle-card">
                <span className="eyebrow">THE ACTIVE WORKSPACE</span>
                <svg viewBox="0 0 240 175" aria-hidden="true">
                  <rect
                    x="30"
                    y="35"
                    width="78"
                    height="110"
                    rx="16"
                    fill="#ffffff12"
                    stroke="#c5dce4"
                  />
                  <rect
                    x="132"
                    y="35"
                    width="78"
                    height="110"
                    rx="16"
                    fill="#ffffff08"
                    stroke="#c5dce466"
                  />
                  <path
                    d="M120 15v145"
                    stroke="#c5dce4"
                    strokeDasharray="3 5"
                  />
                  <path
                    d="M49 94V66h40v28zm0 9h40m-40 12h27m70-21V66h40v28zm0 9h40m-40 12h27"
                    stroke="#c5dce4"
                    fill="none"
                  />
                  <circle cx="120" cy="90" r="12" fill="#b9d1db" />
                  <path
                    d="m115 90 4 4 6-9"
                    stroke="#34505e"
                    fill="none"
                    strokeWidth="2"
                  />
                </svg>
                <h2>
                  Your own keys.
                  <br />
                  Your own room.
                </h2>
                <p>
                  Identity establishes membership. The transaction binds the
                  tenant. RLS guards the rows.
                </p>
                <label className="dark-label">
                  Authorized store
                  <select
                    value={tenantId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setTenant(id);
                      setData(null);
                      setProof(null);
                      pending.current = null;
                      void s.action(() => load(id));
                    }}
                  >
                    {identity.tenants.map((t: any) => (
                      <option value={t.id} key={t.id}>
                        {t.name} · {t.role}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="dark-rule">
                  <span>{data.role}</span>
                  <span>{tenantId.toUpperCase()}</span>
                </div>
                <small>
                  The selector never grants membership. It lists only your
                  authorized stores.
                </small>
              </section>
              <section className="card space">
                <span className="eyebrow">DEFENSE IN DEPTH</span>
                <h2>
                  A filter can be forgotten.
                  <br />A boundary must not.
                </h2>
                <p className="muted">
                  RLS is forced on all seven tenant tables. The app role cannot
                  own tables, bypass RLS or disable it.
                </p>
              </section>
            </aside>
            <main className="main-stack">
              {tab === "Isolation proof" ? (
                <>
                  <section className="card">
                    <span className="eyebrow">TRY THE OTHER DOOR</span>
                    <h2>A real request. A real boundary.</h2>
                    <p className="muted">
                      Send an authenticated request for the other store. A
                      single-store identity gets 403 with no catalog. The
                      dual-store viewer is authorized to read both—but still
                      cannot write.
                    </p>
                    <button
                      className="cta"
                      disabled={s.busy}
                      onClick={() => void s.action(probe)}
                    >
                      Probe the other tenant <span className="circle">↗</span>
                    </button>
                    {proof && (
                      <div
                        className={
                          "boundary-result " +
                          (proof.status === 403 ? "blocked" : "")
                        }
                      >
                        <span className="eyebrow">ACTUAL HTTP RESPONSE</span>
                        <strong>{proof.status}</strong>
                        <b>{proof.code.replaceAll("_", " ")}</b>
                        <small>
                          {proof.target} · {proof.returnedProducts} product rows
                          returned
                        </small>
                      </div>
                    )}
                    <p className="fine">
                      This is not a synthetic badge. The button makes a real API
                      request with your current authenticated session.
                    </p>
                  </section>
                  <section className="card">
                    <span className="eyebrow">
                      RUNTIME DATABASE CAPABILITIES
                    </span>
                    <h2>Restricted, before the first query.</h2>
                    {[
                      ["Current database role", data.security.role],
                      ["Actual session login", data.security.login],
                      [
                        "Forced row-level security",
                        String(data.security.forced_rls),
                      ],
                      ["Elevated / BYPASSRLS", String(data.security.elevated)],
                      [
                        "Owner role membership",
                        String(data.security.owner_member),
                      ],
                      ["Schema CREATE", String(data.security.schema_create)],
                      ["TRUNCATE products", String(data.security.can_truncate)],
                    ].map(([label, value]) => (
                      <div className="policy-line" key={label}>
                        <span>{label}</span>
                        <code>{value}</code>
                      </div>
                    ))}
                    <p className="fine">
                      A privileged DB owner can alter the schema. A compromised
                      app connection can set context variables; this is tenant
                      isolation for authenticated requests, not a hostile-owner
                      or compromised-credential guarantee.
                    </p>
                  </section>
                </>
              ) : tab === "Orders" ? (
                <section className="card">
                  <div className="card-head">
                    <div>
                      <span className="eyebrow">
                        ONLY THIS STORE’S MOVEMENTS
                      </span>
                      <h2>A separate paper trail.</h2>
                    </div>
                    <button
                      className="chip"
                      onClick={() => void s.action(() => load())}
                    >
                      Refresh ↻
                    </button>
                  </div>
                  {data.orders.length ? (
                    data.orders.map((o: any) => (
                      <article className="entry" key={o.id}>
                        <div className="row">
                          <strong>{money(o.total_rwf)} RWF</strong>
                          <span className="pill ok">RECORDED</span>
                        </div>
                        <code>{o.id}</code>
                        <p className="muted">
                          {o.actor_id} ·{" "}
                          {new Date(o.created_at).toLocaleString("en-GB")}
                        </p>
                      </article>
                    ))
                  ) : (
                    <div className="empty">
                      <span>◌</span>
                      <h3>No orders in this store yet.</h3>
                      <p>
                        Another tenant’s orders never fill this empty state.
                      </p>
                    </div>
                  )}
                </section>
              ) : (
                <section className="card">
                  <div className="card-head">
                    <div>
                      <span className="eyebrow">THE LOCAL COLLECTION</span>
                      <h2>Belongs here. Stays here.</h2>
                    </div>
                    <button
                      className="chip"
                      onClick={() => void s.action(() => load())}
                    >
                      Refresh ↻
                    </button>
                  </div>
                  <div className="product-grid">
                    {data.products.map((p: any, i: number) => (
                      <button
                        className={
                          "product-card " +
                          (product?.id === p.id ? "active" : "")
                        }
                        key={p.id}
                        onClick={() => setSelected(p.id)}
                      >
                        <div
                          className={"product-art art-" + p.id}
                          aria-hidden="true"
                        >
                          {p.id === "basket" ? (
                            <svg viewBox="0 0 150 120">
                              <path d="M33 50h84l-12 53H45z" fill="#b99a72" />
                              <path
                                d="M48 50q27-65 54 0M42 64h67m-64 13h61m-59 13h56M59 54v44m15-44v46m16-46v44"
                                stroke="#e4d2b6"
                                strokeWidth="3"
                                fill="none"
                              />
                            </svg>
                          ) : p.id === "linen" ? (
                            <svg viewBox="0 0 150 120">
                              <path
                                d="m30 35 78-8 13 65-77 8z"
                                fill="#c4b8a0"
                              />
                              <path
                                d="m40 43 62-6 9 46-63 8z"
                                stroke="#e6decc"
                                strokeWidth="2"
                                fill="none"
                              />
                              <path
                                d="m48 46 8 40m3-42 8 40m3-41 8 40m3-41 8 40m3-41 8 40"
                                stroke="#b2a48a"
                              />
                            </svg>
                          ) : p.id === "lamp" ? (
                            <svg viewBox="0 0 150 120">
                              <path d="m55 30-25 50h90L95 30z" fill="#c6b386" />
                              <path
                                d="M75 80v25m-20 0h40"
                                stroke="#95846b"
                                strokeWidth="4"
                              />
                            </svg>
                          ) : (
                            <svg viewBox="0 0 150 120">
                              <path
                                d="M40 40h60v40q-30 33-60 0z"
                                fill="#a5b2ac"
                              />
                              <path
                                d="M100 48q40-2 11 32h-11"
                                stroke="#a5b2ac"
                                strokeWidth="10"
                                fill="none"
                              />
                              <ellipse
                                cx="70"
                                cy="40"
                                rx="30"
                                ry="8"
                                fill="#ced6d0"
                              />
                            </svg>
                          )}
                          <span>
                            0{i + 1} / {tenantId.toUpperCase()}
                          </span>
                        </div>
                        <div className="product-info">
                          <span className="pill">{p.stock} IN STOCK</span>
                          <h3>{p.name}</h3>
                          <strong>
                            {money(p.price_rwf)} <small>RWF</small>
                          </strong>
                          <p>
                            rev {p.revision} · {p.id}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              <section className="card cache-card">
                <span className="eyebrow">
                  CACHE ISOLATION / REVISION-BOUND
                </span>
                <h2>
                  Shared speed.
                  <br />
                  Never shared inventory.
                </h2>
                <p className="muted">
                  A product change advances this tenant’s database revision.
                  Cache lookups include both tenant and revision; a stale key
                  cannot substitute for the latest committed catalog.
                </p>
                <code>{data.cache.key}</code>
                <div className="chips">
                  <span className="pill">Tenant {tenantId}</span>
                  <span className="pill">Version {data.cache.version}</span>
                  <span className="pill">
                    {data.cache.hit ? "Cache hit" : "Database read"}
                  </span>
                </div>
              </section>
            </main>
            <aside>
              {product ? (
                <>
                  <section className="card">
                    <span className="eyebrow">
                      {data.role === "VIEWER"
                        ? "READ-ONLY PRODUCT VIEW"
                        : "THE STORE DESK"}
                    </span>
                    <h2>{product.name}</h2>
                    <p className="muted">
                      Product ID “{product.id}” belongs to tenant “{tenantId}”.
                      The same ID in another store is a different row.
                    </p>
                    <div className="price-box">
                      <small>SERVER PRICE / RWF</small>
                      <strong>{money(product.price_rwf)}</strong>
                    </div>
                    {data.role !== "VIEWER" ? (
                      <>
                        <label className="field">
                          Order quantity
                          <input
                            type="number"
                            min="1"
                            max="100"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                          />
                        </label>
                        <button
                          className="cta"
                          disabled={s.busy || product.stock < 1}
                          onClick={() => void s.action(order)}
                        >
                          Record store order <span className="circle">↗</span>
                        </button>
                        <p className="fine">
                          Server-priced. Atomic stock change. No payment or
                          physical fulfillment.
                        </p>
                      </>
                    ) : (
                      <p className="fine">
                        Your viewer role cannot create orders or change products
                        in either store.
                      </p>
                    )}
                  </section>
                  {data.role === "OWNER" && (
                    <section className="card warm space">
                      <span className="eyebrow">
                        OWNER CONTROLS / REVISION {product.revision}
                      </span>
                      <h2>Make a local change.</h2>
                      <label className="field">
                        Product name
                        <input
                          value={name}
                          maxLength={120}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        Price · RWF
                        <input
                          type="number"
                          min="1"
                          max="1000000000"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        Available stock
                        <input
                          type="number"
                          min="0"
                          max="1000000"
                          value={stock}
                          onChange={(e) => setStock(e.target.value)}
                        />
                      </label>
                      <button
                        className="cta"
                        disabled={s.busy}
                        onClick={() =>
                          void s.action(async () => {
                            await s.api(
                              "products/" + product.id,
                              {
                                name,
                                priceRwf: Number(price),
                                stock: Number(stock),
                                expectedRevision: product.revision,
                              },
                              "PATCH",
                              { "X-Tenant-Id": tenantId },
                            );
                            await load();
                            s.setMessage(
                              "Product updated inside this tenant. Catalog cache revision advanced.",
                            );
                          })
                        }
                      >
                        Save this tenant’s product{" "}
                        <span className="circle">✓</span>
                      </button>
                    </section>
                  )}
                </>
              ) : null}
              <section className="card space">
                <span className="eyebrow">HONEST PREVIEW MODE</span>
                <h2>
                  Actual policies.
                  <br />
                  Clear boundaries.
                </h2>
                <p className="muted">
                  The portable preview switches to a restricted role inside each
                  transaction. A separate real PostgreSQL LOGIN and actual Redis
                  were verified in the test suite.
                </p>
                <small>
                  Runtime startup refuses elevated roles or missing forced RLS.
                  Owner migrations run separately.
                </small>
              </section>
            </aside>
          </div>
          <footer className="footer">
            <span>TENANT / ONE PLATFORM. SEPARATE WORLDS.</span>
            <span>30 / 48 · NEST + POSTGRESQL RLS + REDIS</span>
            <span>DEMO STORES · NO REAL CUSTOMER DATA</span>
          </footer>
        </>
      ) : (
        <div className="empty">Opening your authorized store…</div>
      )}
    </div>
  );
}
