// Lanzador portable de Soporte LoL: un solo .exe que contiene la app completa.
// La primera vez la descomprime en %LOCALAPPDATA%\SoporteLoL (no en la carpeta temporal,
// que algunos antivirus limpian) y después solo la abre.
package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

//go:embed payload.zip
var payload []byte

//go:embed payload.id
var payloadID string

const exeName = "Soporte LoL.exe"

func msg(text string) {
	user32 := syscall.NewLazyDLL("user32.dll")
	box := user32.NewProc("MessageBoxW")
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString("Soporte LoL")
	box.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x10)
}

func extract(dst string) error {
	r, err := zip.NewReader(bytes.NewReader(payload), int64(len(payload)))
	if err != nil {
		return err
	}
	for _, f := range r.File {
		p := filepath.Join(dst, filepath.FromSlash(f.Name))
		if !strings.HasPrefix(p, filepath.Clean(dst)+string(os.PathSeparator)) {
			continue
		}
		if f.FileInfo().IsDir() {
			os.MkdirAll(p, 0o755)
			continue
		}
		os.MkdirAll(filepath.Dir(p), 0o755)
		rc, err := f.Open()
		if err != nil {
			return err
		}
		out, err := os.Create(p)
		if err != nil {
			rc.Close()
			return err
		}
		_, err = io.Copy(out, rc)
		out.Close()
		rc.Close()
		if err != nil {
			return err
		}
	}
	return nil
}

func main() {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = os.TempDir()
	}
	root := filepath.Join(base, "SoporteLoL")
	id := strings.TrimSpace(payloadID)
	target := filepath.Join(root, "app-"+id)
	ok := filepath.Join(target, ".listo")

	if _, err := os.Stat(ok); err != nil {
		os.MkdirAll(root, 0o755)
		lock := filepath.Join(root, "app-"+id+".descomprimiendo")
		// si otra copia ya está descomprimiendo, espera a que termine
		if st, err := os.Stat(lock); err == nil && time.Since(st.ModTime()) < 3*time.Minute {
			for i := 0; i < 180; i++ {
				time.Sleep(time.Second)
				if _, err := os.Stat(ok); err == nil {
					break
				}
			}
		}
		if _, err := os.Stat(ok); err != nil {
			os.WriteFile(lock, []byte("1"), 0o644)
			tmp := target + ".tmp"
			os.RemoveAll(tmp)
			if err := extract(tmp); err != nil {
				os.Remove(lock)
				msg("No se pudo preparar Soporte LoL:\n" + err.Error() + "\n\nPrueba con la versión en carpeta.")
				return
			}
			os.RemoveAll(target)
			if err := os.Rename(tmp, target); err != nil {
				os.Remove(lock)
				msg("No se pudo preparar Soporte LoL:\n" + err.Error())
				return
			}
			os.WriteFile(ok, []byte(id), 0o644)
			os.Remove(lock)
			// borra versiones anteriores
			if entries, err := os.ReadDir(root); err == nil {
				for _, e := range entries {
					n := e.Name()
					if strings.HasPrefix(n, "app-") && n != "app-"+id && !strings.HasSuffix(n, ".descomprimiendo") {
						os.RemoveAll(filepath.Join(root, n))
					}
				}
			}
		}
	}

	exe := filepath.Join(target, exeName)
	cmd := exec.Command(exe, os.Args[1:]...)
	cmd.Dir = target
	cmd.Env = append(os.Environ(), "PORTABLE_EXECUTABLE_FILE="+os.Args[0])
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: false}
	if err := cmd.Start(); err != nil {
		msg("No se pudo abrir Soporte LoL:\n" + err.Error())
	}
}
