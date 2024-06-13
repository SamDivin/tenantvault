CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS memberships(tenant_id TEXT NOT NULL REFERENCES tenants(id),user_id TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('OWNER','STAFF','VIEWER')),PRIMARY KEY(tenant_id,user_id));
CREATE TABLE IF NOT EXISTS tenant_revisions(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id),version BIGINT NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS products(tenant_id TEXT NOT NULL REFERENCES tenants(id),id TEXT NOT NULL,name TEXT NOT NULL,price_rwf BIGINT NOT NULL CHECK(price_rwf BETWEEN 1 AND 1000000000),stock INTEGER NOT NULL CHECK(stock BETWEEN 0 AND 1000000),revision INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(tenant_id,id));
CREATE TABLE IF NOT EXISTS orders(tenant_id TEXT NOT NULL REFERENCES tenants(id),id TEXT NOT NULL,actor_id TEXT NOT NULL,key TEXT NOT NULL,digest TEXT NOT NULL,total_rwf BIGINT NOT NULL CHECK(total_rwf>=0),created_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,actor_id,key));
CREATE TABLE IF NOT EXISTS order_lines(tenant_id TEXT NOT NULL,order_id TEXT NOT NULL,product_id TEXT NOT NULL,name TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0),unit_rwf BIGINT NOT NULL CHECK(unit_rwf>0),PRIMARY KEY(tenant_id,order_id,product_id),FOREIGN KEY(tenant_id,order_id) REFERENCES orders(tenant_id,id),FOREIGN KEY(tenant_id,product_id) REFERENCES products(tenant_id,id));
CREATE TABLE IF NOT EXISTS tenant_events(tenant_id TEXT NOT NULL REFERENCES tenants(id),id TEXT NOT NULL,actor_id TEXT NOT NULL,event TEXT NOT NULL,detail JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id));
CREATE OR REPLACE FUNCTION tenant_revision_bump() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN UPDATE tenant_revisions SET version=version+1 WHERE tenant_id=NEW.tenant_id;RETURN NEW;END $$;
DROP TRIGGER IF EXISTS product_revision_bump ON products;CREATE TRIGGER product_revision_bump AFTER INSERT OR UPDATE ON products FOR EACH ROW EXECUTE FUNCTION tenant_revision_bump();
CREATE OR REPLACE FUNCTION tenant_identity_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN IF NEW.tenant_id<>OLD.tenant_id OR NEW.id<>OLD.id THEN RAISE EXCEPTION 'TENANT_IDENTITY_IMMUTABLE';END IF;RETURN NEW;END $$;
DROP TRIGGER IF EXISTS product_identity ON products;CREATE TRIGGER product_identity BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION tenant_identity_guard();
CREATE OR REPLACE FUNCTION tenant_immutable() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'TENANT_EVIDENCE_IMMUTABLE';END $$;
DROP TRIGGER IF EXISTS order_frozen ON orders;CREATE TRIGGER order_frozen BEFORE UPDATE OR DELETE ON orders FOR EACH ROW EXECUTE FUNCTION tenant_immutable();
DROP TRIGGER IF EXISTS order_line_frozen ON order_lines;CREATE TRIGGER order_line_frozen BEFORE UPDATE OR DELETE ON order_lines FOR EACH ROW EXECUTE FUNCTION tenant_immutable();
DROP TRIGGER IF EXISTS event_frozen ON tenant_events;CREATE TRIGGER event_frozen BEFORE UPDATE OR DELETE ON tenant_events FOR EACH ROW EXECUTE FUNCTION tenant_immutable();
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS actor_memberships ON memberships;CREATE POLICY actor_memberships ON memberships FOR SELECT USING(user_id=current_setting('app.actor_id',true));
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS member_tenants ON tenants;CREATE POLICY member_tenants ON tenants FOR SELECT USING(EXISTS(SELECT 1 FROM memberships m WHERE m.tenant_id=tenants.id));
DO $$ DECLARE tab TEXT;BEGIN
 FOREACH tab IN ARRAY ARRAY['tenant_revisions','products','orders','order_lines','tenant_events'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('DROP POLICY IF EXISTS tenant_scope ON %I',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id=current_setting(''app.tenant_id'',true) AND EXISTS(SELECT 1 FROM memberships m WHERE m.tenant_id=%I.tenant_id)) WITH CHECK (tenant_id=current_setting(''app.tenant_id'',true) AND EXISTS(SELECT 1 FROM memberships m WHERE m.tenant_id=%I.tenant_id))',tab,tab,tab);
 END LOOP;
END $$;
