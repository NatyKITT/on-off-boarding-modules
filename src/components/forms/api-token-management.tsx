"use client"

import { useEffect, useState } from "react"
import type { Role } from "@prisma/client"
import { format } from "date-fns"
import { Copy, KeyRound, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { joinNameWithTitles } from "@/lib/format-name"
import { ROLE_LABELS } from "@/lib/rbac"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type DbUser = {
  id: string
  name: string | null
  surname: string | null
  email: string
  role: Role
}

type ApiTokenRow = {
  id: number
  label: string
  tokenPrefix: string
  createdAt: string
  lastUsedAt: string | null
  revokedAt: string | null
  user: {
    id: string
    name: string | null
    surname: string | null
    email: string
    role: Role
  }
}

export function ApiTokenManagement() {
  const [users, setUsers] = useState<DbUser[]>([])
  const [tokens, setTokens] = useState<ApiTokenRow[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState("")
  const [label, setLabel] = useState("")
  const [creating, setCreating] = useState(false)
  const [newToken, setNewToken] = useState<string | null>(null)

  async function loadData() {
    setLoading(true)
    try {
      const [usersRes, tokensRes] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/api-tokens", { cache: "no-store" }),
      ])
      const usersJson = await usersRes.json()
      const tokensJson = await tokensRes.json()

      setUsers(usersJson.users ?? [])
      setTokens(tokensJson.data ?? [])
    } catch {
      toast.error("Nepodařilo se načíst data.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  async function handleCreate() {
    if (!selectedUserId || !label.trim()) return

    setCreating(true)
    try {
      const res = await fetch("/api/admin/api-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId, label: label.trim() }),
      })
      const json = await res.json()

      if (!res.ok) {
        toast.error(json.message ?? "Nepodařilo se vytvořit token.")
        return
      }

      setNewToken(json.data.token)
      setLabel("")
      setSelectedUserId("")
      await loadData()
    } finally {
      setCreating(false)
    }
  }

  async function handleRevoke(id: number) {
    const res = await fetch(`/api/admin/api-tokens/${id}`, { method: "DELETE" })

    if (!res.ok) {
      toast.error("Nepodařilo se zrušit token.")
      return
    }

    toast.success("Token byl zrušen.")
    await loadData()
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="size-4" />
          API tokeny
        </CardTitle>
        <Button
          type="button"
          size="sm"
          className="gap-1 bg-[#00847C] text-white hover:bg-[#0B6D73]"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="size-4" />
          Vytvořit token
        </Button>
      </CardHeader>

      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          Osobní tokeny pro čtecí API (/api/1.0/...) – platí jen pro uživatele s
          přístupem do appky (READONLY a výše). Token se zobrazí jen jednou při
          vytvoření.
        </p>

        {loading ? (
          <p className="text-sm text-muted-foreground">Načítám…</p>
        ) : tokens.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Zatím nebyl vytvořen žádný token.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Popisek</TableHead>
                <TableHead>Uživatel</TableHead>
                <TableHead>Token</TableHead>
                <TableHead>Vytvořen</TableHead>
                <TableHead>Poslední použití</TableHead>
                <TableHead>Stav</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tokens.map((tokenRow) => (
                <TableRow key={tokenRow.id}>
                  <TableCell>{tokenRow.label}</TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {joinNameWithTitles(tokenRow.user) || tokenRow.user.email}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {tokenRow.user.email} ·{" "}
                      {ROLE_LABELS[tokenRow.user.role] ?? tokenRow.user.role}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {tokenRow.tokenPrefix}…
                  </TableCell>
                  <TableCell className="text-xs">
                    {format(new Date(tokenRow.createdAt), "d.M.yyyy HH:mm")}
                  </TableCell>
                  <TableCell className="text-xs">
                    {tokenRow.lastUsedAt
                      ? format(new Date(tokenRow.lastUsedAt), "d.M.yyyy HH:mm")
                      : "–"}
                  </TableCell>
                  <TableCell>
                    {tokenRow.revokedAt ? (
                      <Badge
                        variant="outline"
                        className="text-muted-foreground"
                      >
                        Zrušen
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                      >
                        Aktivní
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {!tokenRow.revokedAt && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="gap-1 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRevoke(tokenRow.id)}
                      >
                        <Trash2 className="size-4" />
                        Zrušit
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open)
          if (!open) setNewToken(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Vytvořit API token</DialogTitle>
            <DialogDescription>
              Token se zobrazí jen jednou – uložte si ho hned po vytvoření.
            </DialogDescription>
          </DialogHeader>

          {newToken ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2">
                <code className="flex-1 break-all text-sm">{newToken}</code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(newToken)
                    toast.success("Token zkopírován.")
                  }}
                >
                  <Copy className="size-4" />
                </Button>
              </div>
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Tohle je jediná chvíle, kdy token uvidíte celý. Appka ukládá jen
                jeho otisk.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Uživatel</Label>
                <Select
                  value={selectedUserId}
                  onValueChange={setSelectedUserId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Vyberte uživatele…" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {joinNameWithTitles(user) || user.email} ({user.email})
                        – {ROLE_LABELS[user.role] ?? user.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Popisek</Label>
                <Input
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="Např. Jan Novák – export skript"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            {newToken ? (
              <Button type="button" onClick={() => setCreateOpen(false)}>
                Zavřít
              </Button>
            ) : (
              <Button
                type="button"
                className="bg-[#00847C] text-white hover:bg-[#0B6D73]"
                disabled={!selectedUserId || !label.trim() || creating}
                onClick={handleCreate}
              >
                {creating ? "Vytvářím…" : "Vytvořit"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
